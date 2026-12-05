import { useNavigate, useSearchParams, Navigate } from "react-router-dom";
import { useSubscription } from "@/hooks/useSubscription";
import { useGoBack } from '@/hooks/useGoBack';
import { AssinaturaPadraoView } from '@/components/assinatura/AssinaturaPadraoView';
import { Assinatura2View } from '@/components/assinatura/Assinatura2View';

export default function Assinatura() {
  const navigate = useNavigate();
  const goBack = useGoBack();
  const [searchParams] = useSearchParams();

  const welcomeFlag = searchParams.get('welcome') === '1';
  const previewPlans = searchParams.get('preview') === 'plans' || searchParams.get('planos') === '1';
  const { refresh: refreshSubscription, isPremium, isTrial, loading: subLoading } = useSubscription({ pollOnMount: welcomeFlag });

  // Aguarda checagem da assinatura antes de montar a tela de venda (evita flash e disparo falso de assinatura_aberta)
  if (subLoading && !welcomeFlag && !previewPlans) {
    return <div className="min-h-screen bg-[#0D0F12]" />;
  }

  // Redireciona imediatamente assinantes ativos para seus planos, impedindo acesso indevido ao checkout
  if (!subLoading && isPremium && !isTrial && !previewPlans && !welcomeFlag) {
    return <Navigate to="/planos/ativos" replace />;
  }

  const usarPadraoOriginal = searchParams.get('v') === '1';

  if (usarPadraoOriginal) {
    return (
      <AssinaturaPadraoView
        onSuccess={() => {
          refreshSubscription();
        }}
        onVoltar={() => goBack()}
      />
    );
  }

  // Teste de 3 dias: exibe a Assinatura 2 (Vitalício R$ 49,90 conectado ao Asaas) mantendo a AssinaturaPadraoView congelada.
  return (
    <Assinatura2View
      onSuccess={() => {
        refreshSubscription();
      }}
      onVoltar={() => goBack()}
    />
  );
}
