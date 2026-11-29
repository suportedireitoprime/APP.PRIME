import { createClient } from "npm:@supabase/supabase-js@2";
import { evolution } from "../_shared/evolution.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ADMIN_PHONE_DEFAULT = "+5511991897603";

export const handler = async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const adminDb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "").trim();
    const ADMIN_PHONE = Deno.env.get("ADMIN_PHONE") || ADMIN_PHONE_DEFAULT;
    const agora = new Date();

    const dataFormatada = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      dateStyle: "short",
      timeStyle: "short",
    }).format(agora);

    // --- AÇÃO 1: Notificação de Novo Cadastro ---
    if (action === "notify_signup") {
      const userId = body.user_id ? String(body.user_id).trim() : null;
      const userEmail = body.email ? String(body.email).trim().toLowerCase() : null;

      if (!userId && !userEmail) {
        return new Response(JSON.stringify({ error: "user_id ou email é obrigatório" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // 1. Busca dados completos no perfil ANTES do claim para resolver finalUserId e finalEmail
      let profile: any = null;
      if (userId) {
        const { data } = await adminDb
          .from("profiles")
          .select("id, display_name, email, telefone, whatsapp_number, created_at")
          .eq("id", userId)
          .maybeSingle();
        profile = data;
      } else if (userEmail) {
        const { data } = await adminDb
          .from("profiles")
          .select("id, display_name, email, telefone, whatsapp_number, created_at")
          .ilike("email", userEmail)
          .maybeSingle();
        profile = data;
      }

      const finalUserId = userId || profile?.id || null;
      const resolvedEmail = (profile?.email || userEmail || "").trim().toLowerCase();
      const finalEmail = resolvedEmail || "Não informado";
      const finalNome = profile?.display_name || body.name || (resolvedEmail ? resolvedEmail.split("@")[0] : "") || "Usuário";

      let providerRaw = String(body.method || body.provider || "").toLowerCase();
      if ((!providerRaw || providerRaw === "profile_trigger") && finalUserId) {
        try {
          const { data: authData } = await adminDb.auth.admin.getUserById(finalUserId);
          providerRaw = String(
            authData?.user?.app_metadata?.provider ||
              authData?.user?.identities?.[0]?.provider ||
              "email",
          ).toLowerCase();
        } catch {
          providerRaw = "email";
        }
      }
      const providerLabel = providerRaw.includes("google") ? "Google" : providerRaw.includes("apple") ? "Apple" : "E-mail";
      const telefone = profile?.whatsapp_number || profile?.telefone || body.phone || "Não informado";

      // 2. Claim atômico (Claim-Before-Send): insere em app_events ANTES de enviar no WhatsApp.
      // Os índices únicos parciais garantem que requisições simultâneas não enviem em duplicidade.
      const { data: claimedEvent, error: claimError } = await adminDb
        .from("app_events")
        .insert({
          user_id: finalUserId,
          email: resolvedEmail || null,
          event_name: "admin_notified_signup",
          metadata: {
            provider: providerLabel,
            phone: telefone,
            claimed_at: agora.toISOString(),
          },
        })
        .select("id")
        .single();

      if (claimError) {
        if (claimError.code === "23505") {
          return new Response(JSON.stringify({ ok: true, skipped: "already_notified" }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        throw claimError;
      }

      // 3. Calcula o total de cadastros de hoje no fuso de Brasília (America/Sao_Paulo = UTC-3)
      const brDateStr = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(agora);
      const inicioHojeUtc = new Date(`${brDateStr}T00:00:00-03:00`).toISOString();

      const { count: totalHoje } = await adminDb
        .from("profiles")
        .select("id", { head: true, count: "exact" })
        .gte("created_at", inicioHojeUtc);

      const countFormatado = totalHoje && totalHoje > 0 ? totalHoje : 1;

      const msg = [
        "🆕 *NOVO CADASTRO NO DIREITO PRIME* 🦉",
        "",
        `👤 *Nome:* ${finalNome}`,
        `✉️ *E-mail:* ${finalEmail}`,
        `🔐 *Origem:* ${providerLabel}`,
        `📱 *Telefone:* ${telefone}`,
        `🕐 *Horário:* ${dataFormatada}`,
        "",
        `📊 *Total de cadastros hoje:* ${countFormatado} usuário${countFormatado === 1 ? "" : "s"}`,
      ].join("\n");

      try {
        await evolution.sendText(ADMIN_PHONE, msg);
      } catch (sendErr) {
        // Se o envio falhar, libera o claim para permitir retry legítimo
        if (claimedEvent?.id) {
          await adminDb.from("app_events").delete().eq("id", claimedEvent.id);
        }
        throw sendErr;
      }

      return new Response(JSON.stringify({ ok: true, sent: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // --- AÇÃO 2: Notificação de Nova Assinatura ---
    if (action === "notify_subscription") {
      const paymentId = body.payment_id ? String(body.payment_id).trim() : null;
      const clienteNome = body.name || body.cliente || (body.email ? body.email.split("@")[0] : "Assinante");
      const userEmail = body.email ? String(body.email).trim().toLowerCase() : "Não informado";
      const plano = body.plano || "Vitalício";
      const valor = body.valor ? (String(body.valor).startsWith("R$") ? body.valor : `R$ ${Number(body.valor).toFixed(2).replace(".", ",")}`) : "";
      const metodo = body.metodo || "PIX";

      // Claim atômico (Claim-Before-Send) por payment_id
      const { data: claimedSub, error: claimSubError } = await adminDb
        .from("app_events")
        .insert({
          user_id: body.user_id || null,
          email: userEmail !== "Não informado" ? userEmail : null,
          event_name: "admin_notified_subscription",
          metadata: {
            payment_id: paymentId,
            plano,
            valor,
            metodo,
            claimed_at: agora.toISOString(),
          },
        })
        .select("id")
        .single();

      if (claimSubError) {
        if (claimSubError.code === "23505") {
          return new Response(JSON.stringify({ ok: true, skipped: "already_notified" }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        throw claimSubError;
      }

      const msg = [
        "🔔 *NOVA ASSINATURA CONFIRMADA!* 💰🦉",
        "",
        `👤 *Cliente:* ${clienteNome}`,
        `📧 *E-mail:* ${userEmail}`,
        `💎 *Plano:* ${plano}`,
        ...(valor ? [`💵 *Valor:* ${valor}`] : []),
        `⚡ *Método:* ${metodo}`,
        `🕐 *Horário:* ${dataFormatada}`,
        "",
        "Acesso liberado instantaneamente com sucesso!",
      ].join("\n");

      try {
        await evolution.sendText(ADMIN_PHONE, msg);
      } catch (sendErr) {
        if (claimedSub?.id) {
          await adminDb.from("app_events").delete().eq("id", claimedSub.id);
        }
        throw sendErr;
      }

      return new Response(JSON.stringify({ ok: true, sent: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Ação não reconhecida" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("notify-admin error:", err);
    return new Response(JSON.stringify({ error: String(err?.message || err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
};
