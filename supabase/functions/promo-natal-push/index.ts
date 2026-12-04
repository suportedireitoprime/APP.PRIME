import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const HEADLINES = [
  {
    title: "Presente de Natal: o app todo vitalício por R$ 49,90!",
    body: "Pague 1 vez e estude para sempre (ou 3x de R$ 18,01). Sem mensalidades!",
  },
  {
    title: "Última chance: Acesso Vitalício por R$ 49,90 (-67% OFF)",
    body: "Vade Mecum, Aulas, 18.757 Questões e IA Hórus liberados para sempre!",
  },
  {
    title: "Nunca mais pague mensalidade: Vitalício por R$ 49,90!",
    body: "Garanta no Pix ou em até 3x de R$ 18,01 antes que a oferta de Natal acabe.",
  },
];

async function fetchAllUserIds(
  supabase: ReturnType<typeof createClient>,
  table: string,
  userCol: string,
  applyFilter?: (q: any) => any,
): Promise<string[]> {
  const ids: string[] = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    let q = supabase.from(table).select(userCol).range(from, from + pageSize - 1);
    if (applyFilter) q = applyFilter(q);
    const { data, error } = await q;
    if (error || !data || data.length === 0) break;
    for (const row of data as Record<string, unknown>[]) {
      const val = row[userCol];
      if (typeof val === "string" && val) ids.push(val);
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return ids;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const body = await req.json().catch(() => ({}));
    const dryRun = Boolean(body?.dry_run);

    // 1. Coleta todos os assinantes ativos para exclusão estrita
    const [asaasActiveIds, legacyActiveIds, profilePremiumIds, tokenUserIds] = await Promise.all([
      fetchAllUserIds(supabase, "asaas_subscriptions", "user_id", (q) =>
        q.in("status", ["ACTIVE", "ACTIVE_GRACE", "active", "active_grace"]),
      ),
      fetchAllUserIds(supabase, "assinaturas", "user_id", (q) =>
        q.in("status", ["ativo", "ativa", "ACTIVE", "active"]),
      ),
      fetchAllUserIds(supabase, "profiles", "id", (q) => q.eq("is_premium", true)),
      fetchAllUserIds(supabase, "device_tokens", "user_id", (q) => q.not("user_id", "is", null)),
    ]);

    const subscriberSet = new Set<string>([
      ...asaasActiveIds,
      ...legacyActiveIds,
      ...profilePremiumIds,
    ]);

    const freeUserIds = Array.from(new Set(tokenUserIds)).filter((id) => !subscriberSet.has(id));

    // Alterna a headline a cada janela de 12 horas
    const slotIndex = Math.floor(Date.now() / (12 * 60 * 60 * 1000)) % HEADLINES.length;
    const chosen = HEADLINES[slotIndex];

    if (dryRun || freeUserIds.length === 0) {
      return new Response(
        JSON.stringify({
          ok: true,
          dry_run: dryRun,
          subscribers_excluded: subscriberSet.size,
          free_targets: freeUserIds.length,
          headline: chosen,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 2. Dispara em lotes de 500 usuários via send-push (sem espelhar no canal público)
    const BATCH_SIZE = 500;
    let batchesSent = 0;
    let totalTargeted = 0;
    const errors: string[] = [];

    for (let i = 0; i < freeUserIds.length; i += BATCH_SIZE) {
      const batch = freeUserIds.slice(i, i + BATCH_SIZE);
      const { error } = await supabase.functions.invoke("send-push", {
        body: {
          title: chosen.title,
          body: chosen.body,
          url: "/assinatura",
          personalize: true,
          mirror_canal: false,
          audience: {
            user_ids: batch,
            include_admins: false,
          },
          data: {
            automation_key: "promo_natal_vitalicio_49_12h",
            slot: String(slotIndex),
          },
        },
      });
      if (error) {
        errors.push(error.message || "Erro ao invocar send-push");
      } else {
        batchesSent += 1;
        totalTargeted += batch.length;
      }
    }

    return new Response(
      JSON.stringify({
        ok: errors.length === 0,
        subscribers_excluded: subscriberSet.size,
        free_targets: freeUserIds.length,
        batches_sent: batchesSent,
        total_targeted: totalTargeted,
        headline: chosen,
        errors,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
