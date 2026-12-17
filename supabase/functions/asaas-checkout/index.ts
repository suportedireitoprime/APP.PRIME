import { createClient } from 'npm:@supabase/supabase-js@2';
import { evolution } from '../_shared/evolution.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) throw new Error('Missing Authorization header');

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) throw new Error('Unauthorized');

    const body = await req.json();

    const apiKey = Deno.env.get('ASAAS_API_KEY') || Deno.env.get('ASAAS_WEBHOOK_TOKEN');
    if (!apiKey) {
      throw new Error('API Key do Asaas não configurada');
    }

    const baseUrl = Deno.env.get('ASAAS_API_URL') || 'https://api.asaas.com/v3';

    // Helper for Asaas requests
    const asaasRequest = async (endpoint: string, method: string, data?: any) => {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'access_token': apiKey
        },
        body: data ? JSON.stringify(data) : undefined,
      });
      const json = await res.json();
      if (!res.ok) {
        console.error('Asaas Error:', json);
        throw new Error(json.errors?.[0]?.description || 'Erro na API do Asaas');
      }
      return json;
    };

    // --- Action: check_status (Consulta somente leitura; liberação ocorre exclusivamente via webhook) ---
    if (body.action === 'check_status') {
      const paymentId = body.paymentId;
      if (!paymentId) throw new Error('paymentId obrigatório para verificação');

      const payment = await asaasRequest(`/payments/${paymentId}`, 'GET');

      // Validação estrita: confere se o pagamento pertence ao usuário autenticado
      const extRef = payment.externalReference || '';
      const [refUserId] = extRef.includes('|') ? extRef.split('|') : [extRef, null];
      if (!extRef || !refUserId || refUserId !== user.id) {
        throw new Error('Pagamento não pertence ao usuário autenticado');
      }

      const admin = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      );

      // Verifica se já está ativo no banco
      const { data: confirmedSub } = await admin
        .from('asaas_subscriptions')
        .select('status, started_at')
        .eq('user_id', user.id)
        .in('status', ['ACTIVE', 'ACTIVE_GRACE'])
        .maybeSingle();

      if (confirmedSub) {
        return new Response(JSON.stringify({ confirmed: true, status: payment.status }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Self-healing: se a API oficial do Asaas já confirma o pagamento como pago,
      // ativa imediatamente caso o webhook tenha atrasado.
      const isPaidInAsaas = ['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'].includes(payment.status);
      if (isPaidInAsaas) {
        const [, refPlanRaw] = extRef.includes('|') ? extRef.split('|') : [extRef, 'anual'];
        const refPlan = refPlanRaw || 'anual';
        const isVit = refPlan.startsWith('vitalicio');
        const isMen = refPlan.startsWith('mensal');
        const planoFinal = isVit ? 'vitalicio' : (isMen ? 'mensal' : 'anual');
        const diasCiclo = isMen ? 34 : 370;
        const now = new Date();
        const expiresAt = isVit ? null : new Date(now.getTime() + diasCiclo * 24 * 3600 * 1000).toISOString();

        const { data: prevSub } = await admin
          .from('asaas_subscriptions')
          .select('started_at')
          .eq('user_id', user.id)
          .maybeSingle();

        await admin.from('asaas_subscriptions').upsert({
          user_id: user.id,
          plano: planoFinal,
          status: 'ACTIVE',
          asaas_customer_id: payment.customer || null,
          asaas_subscription_id: paymentId,
          started_at: prevSub?.started_at || now.toISOString(),
          expires_at: expiresAt,
          origem: 'asaas',
          updated_at: now.toISOString(),
        }, { onConflict: 'user_id' });

        await admin.from('profiles').update({
          is_premium: true,
          updated_at: now.toISOString(),
        }).eq('id', user.id);

        return new Response(JSON.stringify({ confirmed: true, status: payment.status }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ confirmed: false, status: payment.status }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // --- Action: checkout regular (Criação de Cobrança / Assinatura) ---
    const { plan, email, name, cpfCnpj, creditCard, creditCardHolderInfo, phone, installmentCount } = body; 

    const VALID_PLANS = [
      'mensal',
      'anual',
      'anual_regular_pix',
      'vitalicio',
      'vitalicio_pix',
    ];
    if (!VALID_PLANS.includes(plan)) {
      throw new Error('Plano inválido ou indisponível.');
    }

    if (plan === 'mensal' && !creditCard) {
      throw new Error('Plano mensal aceita apenas cartão de crédito');
    }

    // 1. Salva o telefone do cliente diretamente no perfil para WhatsApp e suporte
    const rawPhone = phone || creditCardHolderInfo?.phone;
    if (rawPhone) {
      const cleanPhone = String(rawPhone).replace(/\D/g, '');
      if (cleanPhone.length >= 10) {
        try {
          const adminProfileClient = createClient(
            Deno.env.get('SUPABASE_URL')!,
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
          );
          const e164 = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;
          await adminProfileClient.from('profiles').update({
            telefone: cleanPhone,
            whatsapp_number: e164,
            updated_at: new Date().toISOString()
          }).eq('id', user.id);
        } catch (phoneErr) {
          console.warn('Erro ao atualizar telefone do perfil:', phoneErr);
        }
      }
    }

    // 2. Check or Create Customer
    let customerId = '';
    const userEmail = (email || user.email || '').trim().toLowerCase();
    const finalCpfCnpj = cpfCnpj || creditCardHolderInfo?.cpfCnpj;
    let searchRes = await asaasRequest(`/customers?email=${encodeURIComponent(userEmail)}`, 'GET');
    
    // Fallback: busca por CPF
    if ((!searchRes.data || searchRes.data.length === 0) && finalCpfCnpj) {
      const sanitizedCpf = String(finalCpfCnpj).replace(/\D/g, '');
      if (sanitizedCpf.length >= 11) {
        searchRes = await asaasRequest(`/customers?cpfCnpj=${encodeURIComponent(sanitizedCpf)}`, 'GET');
      }
    }

    if (searchRes.data && searchRes.data.length > 0) {
      customerId = searchRes.data[0].id;
      if (finalCpfCnpj && !searchRes.data[0].cpfCnpj) {
        await asaasRequest(`/customers/${customerId}`, 'POST', { cpfCnpj: finalCpfCnpj });
      }
    } else {
      const newCustomer = await asaasRequest('/customers', 'POST', {
        name: name || creditCardHolderInfo?.name || 'Usuário Prime',
        email: userEmail,
        cpfCnpj: finalCpfCnpj || undefined,
        phone: phone || creditCardHolderInfo?.phone || undefined,
        externalReference: user.id
      });
      customerId = newCustomer.id;
    }

    // 2. Create Charge or Subscription
    let invoiceUrl = '';
    let pixQrCode = '';
    let pixCopyPaste = '';
    let paymentId = '';
    const today = new Date().toISOString().split('T')[0];

    const isCreditCard = !!creditCard;
    const isVitalicio = plan === 'vitalicio' || plan === 'vitalicio_pix';
    const isPixPlan = plan === 'vitalicio_pix' || plan === 'anual_regular_pix';
    const billingType = isPixPlan ? 'PIX' : (isCreditCard ? 'CREDIT_CARD' : 'UNDEFINED');
    const isInstallment = installmentCount && installmentCount > 1;
    
    let sub: any;

    // TODOS os pagamentos via PIX ou compras avulsas/parceladas vão para /payments
    if (isPixPlan || isVitalicio || isInstallment) {
      // Preços oficiais: Vitalício = R$ 149,90, Anual = R$ 89,90, Mensal = R$ 29,90
      let baseValue = 89.90;
      let maxInstallments = 1;
      let planDescription = 'Direito Prime Anual';

      if (plan === 'vitalicio' || plan === 'vitalicio_pix') {
        baseValue = 149.90;
        maxInstallments = 6;
        planDescription = 'Direito Prime Vitalício';
      } else if (plan === 'mensal' || plan === 'mensal_pix') {
        baseValue = 29.90;
        maxInstallments = 1;
        planDescription = 'Direito Prime Mensal';
      } else if (plan === 'anual' || plan === 'anual_pix' || plan === 'anual_regular_pix' || plan === 'promocao') {
        baseValue = 89.90;
        maxInstallments = 6;
        planDescription = 'Direito Prime Anual';
      }

      const rawNum = installmentCount || 1;
      const num = Math.min(Math.max(1, rawNum), maxInstallments);
      let totalWithTax = baseValue;

      if (isCreditCard && num > 1) {
        // Juros Asaas repassados
        const rates: Record<number, number> = {
          2: 0.058,
          3: 0.083,
          4: 0.108,
          5: 0.133,
          6: 0.158,
        };
        const rate = rates[num] ?? (0.0349 + num * 0.0249);
        totalWithTax = Number((baseValue * (1 + rate)).toFixed(2));
      }

      const paymentPayload: any = {
        customer: customerId,
        billingType: billingType,
        dueDate: today,
        description: isPixPlan 
          ? `${planDescription} PIX` 
          : `${planDescription}${num > 1 ? ` (${num}x)` : ''}`,
        externalReference: `${user.id}|${plan}`,
      };

      if (num > 1) {
        paymentPayload.installmentCount = num;
        paymentPayload.totalValue = totalWithTax;
      } else {
        paymentPayload.value = totalWithTax;
      }

      if (isCreditCard) {
        paymentPayload.creditCard = creditCard;
        paymentPayload.creditCardHolderInfo = creditCardHolderInfo;
      }

      sub = await asaasRequest('/payments', 'POST', paymentPayload);
      paymentId = sub.id;
      invoiceUrl = sub.invoiceUrl;

      // Se for PIX, busca QR code imediatamente
      if (billingType === 'PIX' && sub?.id) {
        const qrCodeRes = await asaasRequest(`/payments/${sub.id}/pixQrCode`, 'GET');
        pixQrCode = qrCodeRes.encodedImage;
        pixCopyPaste = qrCodeRes.payload;
      }
    } else {
      // Assinatura com cartão recorrente mensal
      const subPayload: any = {
        customer: customerId,
        billingType: 'CREDIT_CARD',
        nextDueDate: today,
        externalReference: `${user.id}|${plan}`
      };

      if (plan === 'mensal') {
        subPayload.value = 29.90;
        subPayload.cycle = 'MONTHLY';
        subPayload.description = 'Direito Prime Mensal';
      } else {
        subPayload.value = 89.90;
        subPayload.cycle = 'YEARLY';
        subPayload.description = 'Direito Prime Anual';
      }

      if (isCreditCard) {
        subPayload.creditCard = creditCard;
        subPayload.creditCardHolderInfo = creditCardHolderInfo;
      }

      sub = await asaasRequest('/subscriptions', 'POST', subPayload);
      paymentId = sub.id;
      invoiceUrl = sub.invoiceUrl;

      // Em assinaturas recorrentes (/subscriptions), consulta a 1ª cobrança gerada
      // para confirmar aprovação real do cartão a 0ms.
      try {
        const subPayments = await asaasRequest(`/subscriptions/${sub.id}/payments?limit=1`, 'GET');
        const firstCharge = subPayments?.data?.[0];
        if (firstCharge?.status) {
          sub.firstPaymentStatus = firstCharge.status;
          if (!invoiceUrl && firstCharge.invoiceUrl) invoiceUrl = firstCharge.invoiceUrl;
        }
      } catch (subPayErr) {
        console.warn('Não foi possível consultar 1ª cobrança da assinatura mensal:', subPayErr);
      }
    }

    // Registra registro PENDING em asaas_subscriptions para que o Realtime listener acompanhe
    // Importante: NÃO rebaixa usuários que já possuem assinatura ACTIVE
    try {
      const admin = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      );

      const { data: existingSub } = await admin
        .from('asaas_subscriptions')
        .select('status, plano')
        .eq('user_id', user.id)
        .maybeSingle();

      const isAlreadyActive = existingSub && ['ACTIVE', 'ACTIVE_GRACE', 'active'].includes(existingSub.status);
      const isAlreadyVitalicio = existingSub?.plano === 'vitalicio';

      if (!isAlreadyActive && !isAlreadyVitalicio) {
        const planoFinal = (plan === 'mensal' || plan === 'mensal_pix') 
          ? 'mensal' 
          : (plan === 'vitalicio' || plan === 'vitalicio_pix' ? 'vitalicio' : 'anual');

        await admin.from('asaas_subscriptions').upsert({
          user_id: user.id,
          plano: planoFinal,
          status: 'PENDING',
          asaas_customer_id: customerId,
          asaas_subscription_id: paymentId || sub.id,
          origem: 'asaas',
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });
      }
    } catch (e) {
      console.warn('Pending subscription upsert warning:', e);
    }

    // Se o pagamento no cartão foi aprovado instantaneamente pelo Asaas, ativa no banco a 0ms (PIX só libera via webhook/check_status)
    const effectiveChargeStatus = sub?.firstPaymentStatus || sub?.status;
    const isApproved = ['CONFIRMED', 'RECEIVED', 'PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED'].includes(effectiveChargeStatus);
    if (isCreditCard && !isPixPlan && isApproved) {
      try {
        const admin = createClient(
          Deno.env.get('SUPABASE_URL')!,
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
        );

        const isAnualPlan = plan === 'anual' || plan === 'anual_pix' || plan === 'anual_regular_pix' || plan === 'promocao' || plan === 'vitalicio' || plan === 'vitalicio_pix';
        const planoFinal = (plan === 'mensal' || plan === 'mensal_pix') ? 'mensal' : (plan === 'vitalicio' || plan === 'vitalicio_pix' ? 'vitalicio' : 'anual');
        const diasCiclo = isAnualPlan ? 370 : 34;
        const now = new Date();
        const expiresAt = isVitalicio ? null : new Date(now.getTime() + diasCiclo * 24 * 3600 * 1000).toISOString();

        // Preserva started_at original para não destruir histórico e manter grandfathering
        const { data: existingSub } = await admin
          .from('asaas_subscriptions')
          .select('started_at')
          .eq('user_id', user.id)
          .maybeSingle();

        await admin.from('asaas_subscriptions').upsert({
          user_id: user.id,
          plano: planoFinal,
          status: 'ACTIVE',
          asaas_customer_id: customerId,
          asaas_subscription_id: paymentId || sub.id,
          started_at: existingSub?.started_at || now.toISOString(),
          expires_at: expiresAt,
          origem: 'asaas',
          updated_at: now.toISOString(),
        }, { onConflict: 'user_id' });

        await admin.from('profiles').update({
          is_premium: true,
          updated_at: now.toISOString(),
        }).eq('id', user.id);

        await admin.from('app_events').insert({
          user_id: user.id,
          email: userEmail,
          event_name: 'purchase',
          metadata: {
            plano: planoFinal,
            value: sub.value || (isAnualPlan ? (isVitalicio ? 149.90 : 89.90) : 29.90),
            currency: 'BRL',
            source: 'asaas_checkout_direct',
            payment_id: paymentId || sub.id,
            billingType: billingType,
          }
        });
      } catch (dbErr) {
        console.warn('Persistência direta pós-checkout falhou (webhook cuidará):', dbErr);
      }
    }

    return new Response(JSON.stringify({ 
      paymentId: paymentId || sub.id,
      invoiceUrl, 
      pixQrCode, 
      pixCopyPaste,
      status: effectiveChargeStatus || sub.status 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err: any) {
    console.error('asaas-checkout falhou:', err);
    const msg = err.message || 'Erro ao processar cobrança';
    const status = (msg.includes('Unauthorized') || msg.includes('Missing Authorization')) ? 401
      : msg.includes('não pertence') ? 403
      : 400;
    return new Response(JSON.stringify({ error: msg }), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
