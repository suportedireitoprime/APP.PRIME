import { PRECO_MENSAL, PRECO_ANUAL, PRECO_VITALICIO, PRECO_VITALICIO_PROMOCIONAL, MAX_PARCELAS_ANUAL, MAX_PARCELAS_VITALICIO, MAX_PARCELAS_VITALICIO_PROMOCIONAL, parcelamento, brl, isAnual, isMensal, isVitalicio, isVitalicioPromocional, type PlanoCheckout } from '@/lib/precos';
import React, { useState, useEffect, useRef } from 'react';
import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, CreditCard, ShieldCheck, User, MapPin, Smartphone, ArrowRight, CheckCircle2, Copy, X, ChevronLeft, Clock, ChevronDown, RefreshCw } from "lucide-react";
import { supabase } from '@/integrations/supabase/client';
import { logDb } from '@/lib/appEvents';
import { toast } from "sonner";
import { openExternal } from '@/lib/nativeBrowser';
import { motion, AnimatePresence } from "framer-motion";
import { haptic } from '@/lib/nativeHaptics';
import confetti from 'canvas-confetti';
import { useSubscription, notifySubscriptionUpdated } from '@/hooks/useSubscription';

type AsaasSubscriptionRow = Database['public']['Tables']['asaas_subscriptions']['Row'];

interface AsaasCheckoutRequest {
  plan: PlanoCheckout;
  email: string;
  name: string;
  cpfCnpj: string;
  phone: string;
  installmentCount: number;
  creditCard?: {
    holderName: string;
    number: string;
    expiryMonth: string;
    expiryYear: string;
    ccv: string;
  };
  creditCardHolderInfo?: {
    name: string;
    email: string;
    cpfCnpj: string;
    postalCode: string;
    addressNumber: string;
    phone: string;
  };
}

interface AsaasCheckoutResponse {
  subscriptionId?: string;
  paymentId?: string;
  invoiceUrl?: string;
  status?: string;
  pixQrCode?: string | null;
  pixCopyPaste?: string | null;
  error?: string;
}

interface AsaasCheckStatusResponse {
  confirmed?: boolean;
  status?: string;
  error?: string;
}

interface StoredPixCheckoutSession {
  userEmail: string;
  plan: PlanoCheckout;
  paymentId: string | null;
  qrCode: string;
  payload: string;
  expiryTime: number;
}

const PIX_SESSION_STORAGE_KEY = 'direitoprime:active_pix_checkout:v1';

const isPixPlanOption = (p: PlanoCheckout): boolean =>
  p === 'anual_regular_pix' ||
  p === 'mensal_pix' ||
  p === 'vitalicio_pix' ||
  p === 'vitalicio_promocional_pix' ||
  p === 'vitalicio_89_pix';

const clearStoredPixSession = (): void => {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(PIX_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota/security errors
  }
};

const readStoredPixSession = (
  expectedPlan: PlanoCheckout,
  expectedEmail: string,
): StoredPixCheckoutSession | null => {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(PIX_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPixCheckoutSession>;
    if (
      !parsed ||
      parsed.plan !== expectedPlan ||
      (parsed.userEmail || '').toLowerCase() !== (expectedEmail || '').toLowerCase() ||
      typeof parsed.qrCode !== 'string' ||
      !parsed.qrCode ||
      typeof parsed.payload !== 'string' ||
      typeof parsed.expiryTime !== 'number'
    ) {
      return null;
    }
    if (parsed.expiryTime <= Date.now() + 5000) {
      clearStoredPixSession();
      return null;
    }
    return {
      userEmail: parsed.userEmail || expectedEmail,
      plan: parsed.plan,
      paymentId: typeof parsed.paymentId === 'string' ? parsed.paymentId : null,
      qrCode: parsed.qrCode,
      payload: parsed.payload,
      expiryTime: parsed.expiryTime,
    };
  } catch {
    return null;
  }
};

const writeStoredPixSession = (session: StoredPixCheckoutSession): void => {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(PIX_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota/security errors
  }
};

interface CheckoutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: PlanoCheckout | null;
  userEmail: string;
  userName: string;
  onSuccess: () => void;
}

// Funções de máscara simples
const maskCPF = (v: string) => v.replace(/\D/g, '').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2').slice(0, 14);
const maskCEP = (v: string) => v.replace(/\D/g, '').replace(/(\d{5})(\d)/, '$1-$2').slice(0, 9);
const maskPhone = (v: string) => v.replace(/\D/g, '').replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2').slice(0, 15);
const maskCard = (v: string) => v.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ').slice(0, 19);
const maskExpiry = (v: string) => {
  if (!v) return '';
  const trimmed = v.trim();
  // Se vier no formato ISO YYYY-MM ou YYYY/MM (comum em autofill)
  if (/^\d{4}[-/]\d{1,2}$/.test(trimmed)) {
    const parts = trimmed.split(/[-/]/);
    const mm = parts[1].padStart(2, '0');
    const yy = parts[0].slice(-2);
    return `${mm}/${yy}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  // Se vier 6 dígitos (ex: MMYYYY "082029" ou YYYYMM "202908")
  if (digits.length === 6) {
    if (Number(digits.slice(0, 2)) >= 1 && Number(digits.slice(0, 2)) <= 12) {
      return `${digits.slice(0, 2)}/${digits.slice(4, 6)}`;
    } else if (Number(digits.slice(4, 6)) >= 1 && Number(digits.slice(4, 6)) <= 12) {
      return `${digits.slice(4, 6)}/${digits.slice(2, 4)}`;
    }
  }
  return digits.replace(/(\d{2})(\d)/, '$1/$2').slice(0, 5);
};
const maskCVC = (v: string) => v.replace(/\D/g, '').slice(0, 4);

const isValidCPF = (cpf: string) => {
  const strCPF = cpf.replace(/\D/g, '');
  if (strCPF.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(strCPF)) return false;
  
  let sum = 0;
  let remainder;
  
  for (let i = 1; i <= 9; i++) sum = sum + parseInt(strCPF.substring(i - 1, i)) * (11 - i);
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(strCPF.substring(9, 10))) return false;
  
  sum = 0;
  for (let i = 1; i <= 10; i++) sum = sum + parseInt(strCPF.substring(i - 1, i)) * (12 - i);
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(strCPF.substring(10, 11))) return false;
  
  return true;
};

const CreditCardPreview = ({ name, number, expiry, cvc, isFlipped }: { name: string, number: string, expiry: string, cvc: string, isFlipped: boolean }) => {
  return (
    <div className="relative w-full max-w-[320px] mx-auto aspect-[1.586/1] mb-8 mt-2" style={{ perspective: "1000px" }}>
      <motion.div
        className="w-full h-full relative"
        animate={{ rotateY: isFlipped ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* Front */}
        <div 
          className="absolute inset-0 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-white/10 shadow-2xl overflow-hidden p-5 flex flex-col justify-between"
          style={{ backfaceVisibility: "hidden" }}
        >
           {/* Chips and Logos */}
           <div className="flex justify-between items-start">
              <div className="w-12 h-8 bg-gradient-to-r from-amber-200 to-amber-500 rounded-md opacity-80 flex items-center justify-center">
                 <div className="w-8 h-5 border border-amber-800/30 rounded-sm"></div>
              </div>
              <div className="text-white/30 font-black italic">PRIME</div>
           </div>
           
           <div>
             <div className="text-white/80 font-mono text-xl tracking-widest mb-2 shadow-sm">
               {number || '•••• •••• •••• ••••'}
             </div>
             <div className="flex justify-between items-end">
               <div className="flex flex-col">
                 <span className="text-[9px] text-white/50 uppercase tracking-wider">Titular</span>
                 <span className="text-white font-medium uppercase text-sm tracking-widest truncate max-w-[150px]">
                   {name || 'NOME IMPRESSO'}
                 </span>
               </div>
               <div className="flex flex-col items-end">
                 <span className="text-[9px] text-white/50 uppercase tracking-wider">Validade</span>
                 <span className="text-white font-mono text-sm tracking-widest">
                   {expiry || '••/••'}
                 </span>
               </div>
             </div>
           </div>
        </div>

        {/* Back */}
        <div 
          className="absolute inset-0 rounded-2xl bg-gradient-to-br from-slate-900 to-black border border-white/10 shadow-2xl overflow-hidden flex flex-col justify-center" 
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
           <div className="w-full h-12 bg-black/80 absolute top-6"></div>
           <div className="px-4 w-full flex justify-end absolute top-24">
              <div className="bg-white text-black px-3 py-1 rounded text-sm font-mono font-bold w-16 text-center">
                {cvc || '•••'}
              </div>
           </div>
           <div className="absolute bottom-4 left-4 right-4 text-[8px] text-white/20 text-center uppercase">
             Este Cartão é seguro e processado com criptografia.
           </div>
        </div>
      </motion.div>
    </div>
  );
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ open, onOpenChange, plan, userEmail, userName, onSuccess }) => {
  const { isPremium, isTrial } = useSubscription();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [loading, setLoading] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [installmentCount, setInstallmentCount] = useState<number>(1);
  const [activePlan, setActivePlan] = useState<PlanoCheckout>('anual');

  // Proteção absoluta: Se o usuário já é assinante ativo, bloqueia o checkout imediatamente
  useEffect(() => {
    if (open && isPremium && !isTrial) {
      toast.info('Sua assinatura já está ativa.');
      onOpenChange(false);
    }
  }, [open, isPremium, isTrial, onOpenChange]);

  useEffect(() => {
    if (plan) {
      setActivePlan(plan);
    }
  }, [plan]);

  const isPix = isPixPlanOption(activePlan);

  const isOnlyPix = false;

  useEffect(() => {
    const max = isVitalicioPromocional(activePlan)
      ? MAX_PARCELAS_VITALICIO_PROMOCIONAL
      : isVitalicio(activePlan) ? MAX_PARCELAS_VITALICIO : MAX_PARCELAS_ANUAL;
    if (installmentCount > max) setInstallmentCount(max);
  }, [installmentCount, activePlan]);

  const getInstallmentDetails = (num: number) => {
    const preco = isVitalicioPromocional(activePlan)
      ? PRECO_VITALICIO_PROMOCIONAL
      : isVitalicio(activePlan) ? PRECO_VITALICIO : PRECO_ANUAL;
    const max = isVitalicioPromocional(activePlan)
      ? MAX_PARCELAS_VITALICIO_PROMOCIONAL
      : isVitalicio(activePlan) ? MAX_PARCELAS_VITALICIO : MAX_PARCELAS_ANUAL;
    const { total, parcela, parcelas } = parcelamento(num, preco, max);
    return {
      total,
      installmentValue: parcela,
      label: parcelas <= 1 ? `1x de ${brl(total)} à vista` : `${parcelas}x de ${brl(parcela)}`,
    };
  };

  const [addressInfo, setAddressInfo] = useState<string>('');
  const [isFlipped, setIsFlipped] = useState(false);
  
  const [formData, setFormData] = useState({
    name: userName || '',
    cpf: '',
    phone: '',
    cep: '',
    address: '',
    addressNumber: '',
    neighborhood: '',
    city: '',
    uf: '',
    cardNumber: '',
    cardName: '',
    cardExpiry: '',
    cardCvc: ''
  });

  const [pixData, setPixData] = useState<{ qrCode: string; payload: string } | null>(null);
  const [pixPaymentId, setPixPaymentId] = useState<string | null>(null);
  const [pixTimeLeft, setPixTimeLeft] = useState<number>(600);
  const [pixExpiryTime, setPixExpiryTime] = useState<number | null>(null);
  const [verifyCooldown, setVerifyCooldown] = useState<number>(0);
  const triggerSuccessAnimation = () => {
    clearStoredPixSession();
    notifySubscriptionUpdated();
    setStep(4);
    haptic.success();
    
    // Animação de confete rica
    const duration = 2500;
    const end = Date.now() + duration;

    const frame = () => {
      confetti({
        particleCount: 5,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: ['#10b981', '#ffffff', '#047857']
      });
      confetti({
        particleCount: 5,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: ['#10b981', '#ffffff', '#047857']
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };
    frame();

    setTimeout(() => {
      onSuccess();
      onOpenChange(false);
    }, 2800);
  };

  const isProcessingRef = useRef(false);
  const hasWarnedExpiryRef = useRef(false);
  const cardNumberInputRef = useRef<HTMLInputElement>(null);



  useEffect(() => {
    if (plan) {
      setActivePlan(plan);
    }
  }, [plan]);



  useEffect(() => {
    let isMounted = true;
    if (open) {
      const targetPlan: PlanoCheckout = plan || activePlan;
      if (plan) setActivePlan(plan);
      setInstallmentCount(1);
      setAddressInfo('');
      setVerifyingPayment(false);
      setVerifyCooldown(0);
      hasWarnedExpiryRef.current = false;
      isProcessingRef.current = false;

      const savedPix = isPixPlanOption(targetPlan)
        ? readStoredPixSession(targetPlan, userEmail)
        : null;

      if (savedPix) {
        const remainingSec = Math.max(1, Math.floor((savedPix.expiryTime - Date.now()) / 1000));
        setPixData({ qrCode: savedPix.qrCode, payload: savedPix.payload });
        setPixPaymentId(savedPix.paymentId);
        setPixExpiryTime(savedPix.expiryTime);
        setPixTimeLeft(remainingSec);
        setStep(3);
      } else {
        setStep(1);
        setPixData(null);
        setPixPaymentId(null);
        setPixTimeLeft(600);
        setPixExpiryTime(null);
      }

      setFormData(prev => ({ ...prev, name: userName || prev.name || '', cardName: userName || prev.cardName || '' }));

      void supabase.auth.getSession().then(async ({ data: { session } }) => {
        if (!isMounted || !session?.user?.id) return;
        const { data: profile } = await supabase
          .from('profiles')
          .select('telefone, whatsapp_number, nome_completo, display_name')
          .eq('id', session.user.id)
          .maybeSingle();
        if (!isMounted || !profile) return;
        const resolvedName = profile.nome_completo || profile.display_name || userName || '';
        const resolvedPhone = profile.telefone || profile.whatsapp_number || '';
        setFormData(prev => ({
          ...prev,
          name: prev.name || resolvedName,
          cardName: prev.cardName || resolvedName,
          phone: prev.phone || (resolvedPhone ? maskPhone(String(resolvedPhone)) : ''),
        }));
      }).catch(() => {});
    }
    return () => {
      isMounted = false;
    };
  }, [open, userName, userEmail, plan]);

  // ViaCEP integration
  useEffect(() => {
    if (formData.cep.length === 9) {
      const fetchCep = async () => {
        try {
          const cleanCep = formData.cep.replace(/\D/g, '');
          const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
          const data = await res.json();
          if (!data.erro) {
            setAddressInfo(`${data.logradouro}, ${data.bairro} - ${data.localidade}/${data.uf}`);
            setFormData(prev => ({
              ...prev,
              address: data.logradouro || '',
              neighborhood: data.bairro || '',
              city: data.localidade || '',
              uf: data.uf || ''
            }));
          } else {
            setAddressInfo('CEP não encontrado');
          }
        } catch (e) {
          setAddressInfo('');
        }
      };
      fetchCep();
    } else {
      setAddressInfo('');
    }
  }, [formData.cep]);

  // Item 40: PIX Realtime + Polling Ultrarrápido (2.5s) com detecção instantânea ao voltar do banco
  useEffect(() => {
    if (step !== 3 || !pixData) return;

    let isMounted = true;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let alreadyConfirmed = false;
    const POLL_INTERVAL = 2500; // 2.5s para confirmação instantânea pós-webhook

    const handleSuccess = () => {
      if (!isMounted || alreadyConfirmed) return;
      alreadyConfirmed = true;
      toast.success("Pagamento confirmado via PIX!");
      triggerSuccessAnimation();
    };

    // 1. Escuta Realtime APENAS na tabela asaas_subscriptions vinculada ao pagamento atual (via webhook)
    let channelAsaas: RealtimeChannel | null = null;
    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted || !session?.user?.id) return;
      const uid = session.user.id;

      channelAsaas = supabase
        .channel(`pix-pay-${uid}-${Date.now()}`)
        .on<AsaasSubscriptionRow>('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'asaas_subscriptions',
          filter: `user_id=eq.${uid}`,
        }, (payload: RealtimePostgresChangesPayload<AsaasSubscriptionRow>) => {
          const row = 'id' in payload.new ? payload.new : null;
          const isSubActive = row?.status === 'ACTIVE' || row?.status === 'ACTIVE_GRACE';
          const matchesPayment = !pixPaymentId || row?.asaas_subscription_id === pixPaymentId;
          if (isSubActive && matchesPayment) {
            handleSuccess();
          }
        })
        .subscribe();
    });

    // 2. Polling ativo aguardando confirmação exclusiva do webhook
    const pollCheck = async () => {
      if (!isMounted || alreadyConfirmed) return;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user?.id) {
          const { data } = await supabase.from('asaas_subscriptions')
            .select('status, asaas_subscription_id')
            .eq('user_id', session.user.id)
            .maybeSingle();

          const isSubActive = data?.status === 'ACTIVE' || data?.status === 'ACTIVE_GRACE';
          const matchesPayment = !pixPaymentId || data?.asaas_subscription_id === pixPaymentId;
          if (isSubActive && matchesPayment) {
            handleSuccess();
            return;
          }

          // Consulta somente leitura na edge function para checar confirmação do webhook
          if (pixPaymentId) {
            const { data: checkData } = await supabase.functions.invoke<AsaasCheckStatusResponse>('asaas-checkout', {
              body: { action: 'check_status', paymentId: pixPaymentId }
            });
            if (checkData?.confirmed) {
              handleSuccess();
              return;
            }
          }
        }
      } catch {}

      if (isMounted && !alreadyConfirmed) {
        pollTimer = setTimeout(pollCheck, POLL_INTERVAL);
      }
    };

    pollTimer = setTimeout(pollCheck, POLL_INTERVAL);

    // 3. Verificação instantânea ao retornar para o app após pagar no banco
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && isMounted) {
        void pollCheck();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      isMounted = false;
      if (pollTimer) clearTimeout(pollTimer);
      if (channelAsaas) supabase.removeChannel(channelAsaas);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [step, pixData, pixPaymentId, onSuccess, onOpenChange]);

  // PIX Expiration Timer — stable interval, uses absolute time to survive background states
  useEffect(() => {
    if (step !== 3 || !pixData || !pixExpiryTime) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.floor((pixExpiryTime - Date.now()) / 1000));
      setPixTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [step, pixData, pixExpiryTime]);

  // Item 47: PIX expirado — mantém no step 3 com badge expirado e botão de regenerar
  useEffect(() => {
    if (step === 3 && pixTimeLeft === 0 && !hasWarnedExpiryRef.current) {
      hasWarnedExpiryRef.current = true;
      clearStoredPixSession();
      toast.error('O código PIX expirou. Gere um novo abaixo.');
    }
  }, [pixTimeLeft, step]);

  // Item 48: Cooldown countdown de 5s para anti-spam no botão de verificação
  useEffect(() => {
    if (verifyCooldown <= 0) return;
    const t = setInterval(() => {
      setVerifyCooldown(prev => {
        if (prev <= 1) { clearInterval(t); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [verifyCooldown]);

  const pixExpired = step === 3 && pixTimeLeft === 0;

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleChange = (field: keyof typeof formData, maskFn?: (v: string) => string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    let val = e.target.value;
    if (maskFn) val = maskFn(val);
    setFormData(prev => ({ ...prev, [field]: val }));
  };

  const handleNextStep = () => {
    if (!formData.cpf || !isValidCPF(formData.cpf)) {
      toast.error('Preencha um CPF válido.');
      return;
    }
    if (!formData.phone || formData.phone.length < 14) {
      toast.error('Preencha um telefone válido.');
      return;
    }
    
    if (!isPix) {
      if (!formData.cep || formData.cep.length < 9) {
        toast.error('Preencha um CEP válido.');
        return;
      }

      // Auto-extrai o número se o usuário tiver digitado junto ao logradouro (ex: "Rua do Mestre, 13")
      let resolvedNumber = formData.addressNumber.trim();
      if (!resolvedNumber && formData.address) {
        const match = formData.address.match(/(?:,\s*|\s+n[ºo]?\s*|\s+)(\d+[a-zA-Z]?)(?:\s*|$)/i);
        if (match && match[1]) {
          resolvedNumber = match[1];
          setFormData(prev => ({ ...prev, addressNumber: resolvedNumber }));
        } else {
          // Se não houver número identificado, assume S/N para não bloquear o checkout
          resolvedNumber = 'S/N';
          setFormData(prev => ({ ...prev, addressNumber: 'S/N' }));
        }
      }

      void logDb('checkout_etapa1_concluida', { 
        plano: activePlan,
        parcelas: installmentCount,
        cep: formData.cep,
        cidade: formData.city,
        uf: formData.uf
      });

      setStep(2);
    } else {
      processCheckout();
    }
  };

  const processCheckout = async () => {
    if (!isPix) {
      const cleanCard = formData.cardNumber.replace(/\D/g, '');
      if (cleanCard.length < 13 || cleanCard.length > 19) {
        toast.error('Número de Cartão inválido.');
        return;
      }
      if (formData.cardExpiry.length < 5) {
        toast.error('Validade inválida.');
        return;
      }
      if (formData.cardCvc.length < 3) {
        toast.error('CVV inválido.');
        return;
      }
      if (!formData.cardName) {
        toast.error('Nome impresso no Cartão é obrigatório.');
        return;
      }
    }

    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    setLoading(true);
    try {
      const payload: AsaasCheckoutRequest = {
        plan: activePlan,
        email: userEmail,
        name: formData.name,
        cpfCnpj: formData.cpf.replace(/\D/g, ''),
        phone: formData.phone.replace(/\D/g, ''),
        installmentCount: (activePlan === 'anual' || activePlan.startsWith('vitalicio')) ? installmentCount : 1
      };

      if (!isPix) {
        const [expMonth, expRawYear] = formData.cardExpiry.split('/');
        const expYear = (expRawYear || '').trim().length === 4 
          ? (expRawYear || '').trim() 
          : `20${(expRawYear || '').trim().slice(-2)}`;
        
        // Remove accents for Asaas
        const normalizedHolderName = formData.cardName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

        payload.creditCard = {
          holderName: normalizedHolderName,
          number: formData.cardNumber.replace(/\D/g, ''),
          expiryMonth: (expMonth || '').trim(),
          expiryYear: expYear,
          ccv: formData.cardCvc.trim()
        };
        payload.creditCardHolderInfo = {
          name: normalizedHolderName || userName,
          email: userEmail,
          cpfCnpj: formData.cpf.replace(/\D/g, ''),
          postalCode: formData.cep.replace(/\D/g, ''),
          addressNumber: formData.addressNumber || 'SN',
          phone: formData.phone.replace(/\D/g, '')
        };
      }

      if (!isPix) {
        void logDb('checkout_cc_enviado', { plano: activePlan });
      }

      const { data, error } = await supabase.functions.invoke<AsaasCheckoutResponse>('asaas-checkout', { body: payload });

      if (error) {
        let errorMessage = error.message;
        try {
          const errWithContext = error as { context?: { json?: () => Promise<{ error?: string }> } };
          if (errWithContext.context && typeof errWithContext.context.json === 'function') {
            const errBody = await errWithContext.context.json();
            if (errBody?.error) errorMessage = errBody.error;
          }
        } catch {
          // Fallback to original error.message
        }
        throw new Error(errorMessage || 'Erro ao processar pagamento');
      }

      if (data?.error) {
        if (!isPix) void logDb('checkout_cc_recusado', { erro: data.error });
        throw new Error(data.error);
      }

      if (isPix && data?.pixQrCode) {
        const pixValor = (activePlan === 'vitalicio_promocional_pix' || activePlan === 'vitalicio_89_pix')
          ? PRECO_VITALICIO_PROMOCIONAL
          : isVitalicio(activePlan) ? PRECO_VITALICIO : (isAnual(activePlan) ? PRECO_ANUAL : PRECO_MENSAL);
        const expiryTime = Date.now() + 600 * 1000;
        const copyPaste = data.pixCopyPaste || '';
        void logDb('checkout_pix_gerado', { plano: activePlan, payment_id: data.paymentId || null, valor: pixValor });
        setPixData({ qrCode: data.pixQrCode, payload: copyPaste });
        setPixPaymentId(data.paymentId || null);
        setPixExpiryTime(expiryTime);
        setPixTimeLeft(600);
        writeStoredPixSession({
          userEmail,
          plan: activePlan,
          paymentId: data.paymentId || null,
          qrCode: data.pixQrCode,
          payload: copyPaste,
          expiryTime,
        });
        setStep(3);
      } else if (!isPix) {
        const status = data?.status ?? '';
        if (['CONFIRMED', 'RECEIVED', 'PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED', 'ACTIVE'].includes(status)) {
          void logDb('checkout_cc_aprovado', { plano: activePlan, status });
          toast.success('Assinatura ativada com sucesso!');
          triggerSuccessAnimation();
        } else if (status === 'REJECTED') {
          void logDb('checkout_cc_recusado', { erro: 'Pagamento recusado (REJECTED)' });
          throw new Error('Pagamento recusado. Verifique os dados e tente novamente.');
        } else if (status === 'PENDING') {
          void logDb('checkout_cc_pendente', { plano: activePlan });
          toast.info('Pagamento em análise pela operadora. Seu acesso será liberado automaticamente assim que aprovado!');
          notifySubscriptionUpdated();
          onOpenChange(false);
        } else {
          if (data?.invoiceUrl) {
             void logDb('checkout_cc_aprovado', { plano: activePlan });
             openExternal(data.invoiceUrl);
             onSuccess();
             onOpenChange(false);
          } else {
             void logDb('checkout_cc_recusado', { erro: 'Não autorizado' });
             throw new Error('Pagamento não foi autorizado. Tente outro Cartão.');
          }
        }
      } else if (data?.invoiceUrl) {
        const pixValor = (activePlan === 'vitalicio_promocional_pix' || activePlan === 'vitalicio_89_pix')
          ? PRECO_VITALICIO_PROMOCIONAL
          : isVitalicio(activePlan) ? PRECO_VITALICIO : (isAnual(activePlan) ? PRECO_ANUAL : PRECO_MENSAL);
        void logDb('checkout_pix_gerado', { plano: activePlan, hasUrl: true, payment_id: data.paymentId || null, valor: pixValor });
        openExternal(data.invoiceUrl);
        onSuccess();
        onOpenChange(false);
      } else {
        throw new Error('Erro ao gerar cobrança. Tente novamente.');
      }

    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : 'Erro inesperado ao processar.';
      if (!isPix && !errMessage.includes('verifique os dados')) {
         void logDb('checkout_cc_recusado', { erro: errMessage });
      }
      toast.error(errMessage);
    } finally {
      isProcessingRef.current = false;
      setLoading(false);
    }
  };

  const copyPix = async () => {
    if (!pixData?.payload) return;
    try {
      // Try Capacitor clipboard first for native apps
      const { Capacitor } = await import('@capacitor/core');
      if (Capacitor.isNativePlatform()) {
        const { Clipboard } = await import('@capacitor/clipboard');
        await Clipboard.write({ string: pixData.payload });
      } else {
        await navigator.clipboard.writeText(pixData.payload);
      }
      toast.success('Código PIX copiado!');
    } catch {
      // Fallback: textarea trick
      try {
        const ta = document.createElement('textarea');
        ta.value = pixData.payload;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast.success('Código PIX copiado!');
      } catch {
        toast.error('Não foi possível copiar. Toque e segure o código.');
      }
    }
  };

  const handleVerifyPayment = async () => {
    if (verifyCooldown > 0) return;
    setVerifyingPayment(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        const { data } = await supabase.from('asaas_subscriptions')
          .select('status, asaas_subscription_id')
          .eq('user_id', session.user.id)
          .maybeSingle();

        const isSubActive = data?.status === 'ACTIVE' || data?.status === 'ACTIVE_GRACE';
        const matchesPayment = !pixPaymentId || data?.asaas_subscription_id === pixPaymentId;
        if (isSubActive && matchesPayment) {
          toast.success('Pagamento confirmado!');
          triggerSuccessAnimation();
          return;
        }

        // Consulta somente leitura na edge function para checar confirmação do webhook
        if (pixPaymentId) {
          const { data: checkData } = await supabase.functions.invoke<AsaasCheckStatusResponse>('asaas-checkout', {
            body: { action: 'check_status', paymentId: pixPaymentId }
          });
          if (checkData?.confirmed) {
            toast.success('Pagamento confirmado via PIX!');
            triggerSuccessAnimation();
            return;
          }
        }
      }
      toast.info('Pagamento ainda não confirmado. Aguarde alguns segundos e tente novamente.');
      setVerifyCooldown(5);
    } catch {
      toast.error('Erro ao verificar pagamento.');
    } finally {
      setVerifyingPayment(false);
    }
  };

  const handleRegeneratePixQr = () => {
    clearStoredPixSession();
    hasWarnedExpiryRef.current = false;
    setPixData(null);
    setPixPaymentId(null);
    setPixTimeLeft(600);
    setPixExpiryTime(null);
    if (!formData.cpf || !isValidCPF(formData.cpf) || !formData.phone || formData.phone.length < 14) {
      setStep(1);
      return;
    }
    void processCheckout();
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
    const target = e.target;
    // Pequeno atraso para dar tempo de o teclado nativo subir antes de rolar
    setTimeout(() => {
      try {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (err) {}
    }, 400);
  };

  const getPlanInfo = () => {
    if (isVitalicioPromocional(activePlan)) {
      return {
        title: 'Plano Vitalício Promocional',
        price: brl(PRECO_VITALICIO_PROMOCIONAL),
        sub: isPix ? 'pagamento único no PIX' : 'em até 4x no cartão'
      };
    }
    if (activePlan === 'mensal' || activePlan === 'mensal_pix') return { title: 'Plano Mensal', price: brl(PRECO_MENSAL), sub: '/ mês' };
    if (isAnual(activePlan)) return { title: 'Plano Anual', price: brl(PRECO_ANUAL), sub: '/ ano' };
    if (isVitalicio(activePlan)) return { title: 'Plano Vitalício', price: brl(PRECO_VITALICIO), sub: 'pagamento único' };
    return { title: 'Plano Prime', price: '', sub: '' };
  };

  const planInfo = getPlanInfo();

  return (
    <Dialog open={open} onOpenChange={(v) => !loading && onOpenChange(v)}>
      <DialogContent 
        className="max-w-none sm:max-w-lg w-full min-h-[100vh] sm:min-h-0 sm:max-h-[92vh] h-[100dvh] sm:h-auto m-0 p-0 rounded-none sm:rounded-3xl border-none sm:border sm:border-white/10 flex flex-col bg-gradient-to-b from-zinc-800 to-[#0D0D0D] overflow-hidden shadow-2xl [&>button]:hidden"
      >
        <DialogDescription className="sr-only">Checkout e pagamento do Direito Prime.</DialogDescription>

        
        
        {/* Top Header with Custom Close/Back Button */}
        <div className="relative z-10 flex items-center justify-between px-4 pb-4 pt-[calc(1rem+var(--sai-top,env(safe-area-inset-top,0px)))] bg-background/60 backdrop-blur-xl border-b border-white/5">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => step === 1 ? onOpenChange(false) : setStep(1)}
            disabled={loading}
            className="rounded-full bg-white/20 hover:bg-white/30 transition-colors"
          >
             {step === 1 ? <X className="w-6 h-6" /> : <ChevronLeft className="w-6 h-6" />}
          </Button>
          <DialogTitle className="text-xl font-display font-black flex items-center gap-2 absolute left-1/2 -translate-x-1/2">
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
            Checkout
          </DialogTitle>
          <div className="w-10"></div> {/* Spacer to center the title */}
        </div>
        
        <div className="flex-1 overflow-y-auto relative z-10">
          <div className="max-w-md mx-auto w-full p-6 flex flex-col pb-[calc(8.5rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))]">
            
            {/* Plan Info Card - Hidden on Step 2 as requested */}
            {step !== 2 && (
              <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-zinc-900/95 to-zinc-950/95 backdrop-blur-md p-5 mb-5 flex flex-col items-center justify-center relative overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.45)] text-center">
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest mb-2 border ${
                    isPix
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : 'bg-primary/15 text-primary border-primary/30'
                  }`}
                >
                  {isPix
                    ? 'PAGAMENTO VIA PIX'
                    : (isVitalicioPromocional(activePlan)
                        ? `PARCELAMENTO EM ATÉ ${MAX_PARCELAS_VITALICIO_PROMOCIONAL}X NO CARTÃO`
                        : ((activePlan.includes('anual') || activePlan.startsWith('vitalicio')) ? 'PARCELAMENTO EM ATÉ 6X NO CARTÃO' : 'ASSINATURA MENSAL'))}
                </div>
                <h3 className="font-display text-base sm:text-lg font-black text-white/95 mb-1 uppercase tracking-wide">
                  {planInfo.title}
                </h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-black text-white tracking-tight">{planInfo.price}</span>
                  <span className="text-sm font-semibold text-zinc-400">{planInfo.sub}</span>
                </div>
              </div>
            )}

            {/* Alternador de Método de Pagamento no topo do checkout */}
            {step === 1 && !isMensal(activePlan) && (
              isOnlyPix ? (
                <div className="flex items-center justify-between p-3.5 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl mb-5 text-emerald-300">
                  <div className="flex items-center gap-2">
                    <svg className="w-5 h-5 text-emerald-400" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M5.283 18.36a3.505 3.505 0 0 0 2.493-1.032l3.6-3.6a.684.684 0 0 1 .946 0l3.613 3.613a3.504 3.504 0 0 0 2.493 1.032h.71l-4.56 4.56a3.647 3.647 0 0 1-5.156 0L4.85 18.36ZM18.428 5.627a3.505 3.505 0 0 0-2.493 1.032l-3.613 3.614a.67.67 0 0 1-.946 0l-3.6-3.6A3.505 3.505 0 0 0 5.283 5.64h-.434l4.573-4.572a3.646 3.646 0 0 1 5.156 0l4.559 4.559ZM1.068 9.422 3.79 6.699h1.492a2.483 2.483 0 0 1 1.744.722l3.6 3.6a1.73 1.73 0 0 0 2.443 0l3.614-3.613a2.482 2.482 0 0 1 1.744-.723h1.767l2.737 2.737a3.646 3.646 0 0 1 0 5.156l-2.736 2.736h-1.768a2.482 2.482 0 0 1-1.744-.722l-3.613-3.613a1.77 1.77 0 0 0-2.444 0l-3.6 3.6a2.483 2.483 0 0 1-1.744.722H3.791l-2.723-2.723a3.646 3.646 0 0 1 0-5.156"/>
                    </svg>
                    <span className="text-xs font-bold uppercase tracking-wider">Pagamento Exclusivo via PIX</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                    Aprovação Imediata
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 p-1.5 bg-zinc-900/90 rounded-2xl border border-white/10 mb-5 shadow-inner">
                  <button
                    type="button"
                    onClick={() => {
                      if (isVitalicioPromocional(activePlan)) setActivePlan('vitalicio_promocional_pix');
                      else if (activePlan.startsWith('vitalicio')) setActivePlan('vitalicio_pix');
                      else if (activePlan.includes('anual')) setActivePlan('anual_regular_pix');
                    }}
                    className={`py-3 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      isPix
                        ? 'bg-emerald-500 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.4)] border border-emerald-300/40'
                        : 'text-zinc-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M5.283 18.36a3.505 3.505 0 0 0 2.493-1.032l3.6-3.6a.684.684 0 0 1 .946 0l3.613 3.613a3.504 3.504 0 0 0 2.493 1.032h.71l-4.56 4.56a3.647 3.647 0 0 1-5.156 0L4.85 18.36ZM18.428 5.627a3.505 3.505 0 0 0-2.493 1.032l-3.613 3.614a.67.67 0 0 1-.946 0l-3.6-3.6A3.505 3.505 0 0 0 5.283 5.64h-.434l4.573-4.572a3.646 3.646 0 0 1 5.156 0l4.559 4.559ZM1.068 9.422 3.79 6.699h1.492a2.483 2.483 0 0 1 1.744.722l3.6 3.6a1.73 1.73 0 0 0 2.443 0l3.614-3.613a2.482 2.482 0 0 1 1.744-.723h1.767l2.737 2.737a3.646 3.646 0 0 1 0 5.156l-2.736 2.736h-1.768a2.482 2.482 0 0 1-1.744-.722l-3.613-3.613a1.77 1.77 0 0 0-2.444 0l-3.6 3.6a2.483 2.483 0 0 1-1.744.722H3.791l-2.723-2.723a3.646 3.646 0 0 1 0-5.156"/>
                    </svg>
                    <span>PIX à vista</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isVitalicioPromocional(activePlan)) setActivePlan('vitalicio_promocional');
                      else if (activePlan.startsWith('vitalicio')) setActivePlan('vitalicio');
                      else if (activePlan.includes('anual')) setActivePlan('anual');
                      else setActivePlan('mensal');
                    }}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      !isPix
                        ? 'bg-primary text-white shadow-[0_0_20px_rgba(224,31,71,0.5)] border border-red-400/30'
                        : 'text-muted-foreground hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Cartão</span>
                  </button>
                </div>
              )
            )}

            {/* Step Indicator */}
            {!isPix && (
              <div className="flex items-center justify-center gap-2 mb-2">
                {[1, 2].map(s => (
                  <div key={s} className="flex items-center gap-2">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                      step >= s 
                        ? 'bg-primary text-white shadow-md' 
                        : 'bg-muted/60 text-muted-foreground'
                    }`}>
                      {step > s ? <CheckCircle2 className="w-4 h-4" /> : s}
                    </div>
                    {s < 2 && <div className={`w-8 h-0.5 rounded-full transition-all ${step > 1 ? 'bg-primary' : 'bg-muted/60'}`} />}
                  </div>
                ))}
              </div>
            )}
            {isPix && (
              <div className="flex items-center justify-center gap-2 mb-2">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                  step === 1 ? 'bg-emerald-500 text-white shadow-md' : 'bg-emerald-500 text-white shadow-md'
                }`}>
                  {step > 1 ? <CheckCircle2 className="w-4 h-4" /> : '1'}
                </div>
                <div className={`w-8 h-0.5 rounded-full transition-all ${step === 3 ? 'bg-emerald-500' : 'bg-muted/60'}`} />
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                  step === 3 ? 'bg-emerald-500 text-white shadow-md' : 'bg-muted/60 text-muted-foreground'
                }`}>
                  {step === 3 ? <CheckCircle2 className="w-4 h-4" /> : '2'}
                </div>
              </div>
            )}

            <div className="relative min-h-[400px]">
              <AnimatePresence mode="wait">
                {step === 1 && (
                  <motion.div 
                    key="step1"
                    initial={{ opacity: 0, filter: 'blur(10px)', x: -20 }}
                    animate={{ opacity: 1, filter: 'blur(0px)', x: 0 }}
                    exit={{ opacity: 0, filter: 'blur(10px)', x: 20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-3"
                  >
                    {/* Seleção de Parcelamento como a 1ª Coisa no Cartão */}
                    {!isPix && (activePlan === 'anual' || activePlan.startsWith('vitalicio')) && (
                      <div className="space-y-2 p-3.5 rounded-2xl bg-gradient-to-r from-primary/20 via-primary/10 to-primary/5 border border-primary/40 shadow-[0_0_25px_rgba(224,31,71,0.15)]">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-black text-primary uppercase tracking-wider flex items-center gap-1.5">
                            <CreditCard className="w-4 h-4" />
                            <span>Opção de Parcelamento</span>
                          </Label>
                          <span className="text-[10px] font-bold text-primary bg-primary/10 border border-primary/25 px-2 py-0.5 rounded-full uppercase tracking-wider">
                            Em até {isVitalicioPromocional(activePlan) ? MAX_PARCELAS_VITALICIO_PROMOCIONAL : (isVitalicio(activePlan) ? MAX_PARCELAS_VITALICIO : MAX_PARCELAS_ANUAL)}x
                          </span>
                        </div>
                        <div className="relative">
                          <select 
                            value={installmentCount}
                            onChange={(e) => setInstallmentCount(Number(e.target.value))}
                            onFocus={handleFocus}
                            className="w-full h-12 rounded-xl bg-black/80 border border-primary/50 focus:border-primary focus:ring-2 focus:ring-primary font-black px-3.5 text-sm appearance-none outline-none backdrop-blur-md transition-all text-white cursor-pointer shadow-inner"
                          >
                            {Array.from({ length: isVitalicioPromocional(activePlan) ? MAX_PARCELAS_VITALICIO_PROMOCIONAL : (isVitalicio(activePlan) ? MAX_PARCELAS_VITALICIO : MAX_PARCELAS_ANUAL) }, (_, idx) => idx + 1).map(num => {
                              const details = getInstallmentDetails(num);
                              return (
                                <option key={num} value={num} className="bg-zinc-900 text-white font-medium py-1">
                                  {details.label}
                                </option>
                              );
                            })}
                          </select>
                          <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary pointer-events-none" />
                        </div>
                      </div>
                    )}

                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-muted-foreground flex items-center gap-1 uppercase tracking-wider">
                        <User className="w-3.5 h-3.5"/> Nome Completo
                      </Label>
                      <Input 
                        value={formData.name} 
                        onChange={handleChange('name')}
                        onFocus={handleFocus}
                        placeholder="Nome Completo"
                        className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium text-sm backdrop-blur-md transition-all"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-muted-foreground flex items-center gap-1 uppercase tracking-wider">
                        <User className="w-3.5 h-3.5"/> E-mail
                      </Label>
                      <Input 
                        value={userEmail || ''} 
                        disabled
                        className="h-11 rounded-xl bg-black/20 border-white/10 font-medium text-sm opacity-50 backdrop-blur-md cursor-not-allowed"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-muted-foreground flex items-center gap-1 uppercase tracking-wider">
                        <User className="w-3.5 h-3.5"/> CPF (Obrigatório)
                      </Label>
                      <Input 
                        value={formData.cpf} 
                        onChange={handleChange('cpf', maskCPF)}
                        onFocus={handleFocus}
                        placeholder="000.000.000-00" 
                        className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium text-sm backdrop-blur-md transition-all"
                        inputMode="numeric"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-muted-foreground flex items-center gap-1 uppercase tracking-wider">
                        <Smartphone className="w-3.5 h-3.5"/> Telefone
                      </Label>
                      <Input 
                        value={formData.phone} 
                        onChange={handleChange('phone', maskPhone)}
                        onFocus={handleFocus}
                        placeholder="(00) 00000-0000" 
                        className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium text-sm backdrop-blur-md transition-all"
                        inputMode="numeric"
                      />
                    </div>

                    {!isPix && (
                      <>
                        <div className="space-y-1">
                            <Label className="text-xs font-bold text-muted-foreground flex items-center gap-1 uppercase tracking-wider">
                              <MapPin className="w-3.5 h-3.5"/> CEP
                            </Label>
                            <Input 
                              value={formData.cep} 
                              onChange={handleChange('cep', maskCEP)}
                              onFocus={handleFocus}
                              placeholder="00000-000" 
                              className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium text-sm backdrop-blur-md transition-all"
                              inputMode="numeric"
                            />
                          </div>

                        <AnimatePresence>
                          {addressInfo && (
                            <motion.div 
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="space-y-3 pt-2"
                            >
                              <div className="grid grid-cols-12 gap-2">
                                <div className="col-span-8 space-y-1">
                                  <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider pl-1">Endereço</Label>
                                  <Input 
                                    value={formData.address} 
                                    onChange={handleChange('address')}
                                    onFocus={handleFocus}
                                    placeholder="Rua, Avenida..." 
                                    className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium text-sm backdrop-blur-md transition-all"
                                  />
                                </div>
                                <div className="col-span-4 space-y-1">
                                  <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider pl-1">Número</Label>
                                  <Input 
                                    value={formData.addressNumber} 
                                    onChange={handleChange('addressNumber')}
                                    onFocus={handleFocus}
                                    placeholder="Nº ou S/N" 
                                    className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium text-sm backdrop-blur-md transition-all"
                                  />
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                  <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider pl-1">Bairro</Label>
                                  <Input 
                                    value={formData.neighborhood} 
                                    onChange={handleChange('neighborhood')}
                                    onFocus={handleFocus}
                                    placeholder="Bairro" 
                                    className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium text-sm backdrop-blur-md transition-all"
                                  />
                                </div>
                                <div className="grid grid-cols-3 gap-3">
                                  <div className="col-span-2 space-y-1">
                                    <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider pl-1">Cidade</Label>
                                    <Input 
                                      value={formData.city} 
                                      onChange={handleChange('city')}
                                      onFocus={handleFocus}
                                      placeholder="Cidade" 
                                      className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium text-sm backdrop-blur-md transition-all"
                                    />
                                  </div>
                                  <div className="col-span-1 space-y-1">
                                    <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider pl-1">UF</Label>
                                    <Input 
                                      value={formData.uf} 
                                      onChange={handleChange('uf')}
                                      onFocus={handleFocus}
                                      placeholder="SP" 
                                      maxLength={2}
                                      className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium text-sm backdrop-blur-md transition-all uppercase"
                                    />
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </>
                    )}

                    <div className="pt-4">
                      <Button 
                        onClick={handleNextStep}
                        disabled={loading}
                        className="w-full h-12 rounded-xl font-black bg-primary hover:bg-primary/90 text-white text-sm transition-all active:opacity-70 shadow-[0_8px_30px_rgba(224,31,71,0.3)]"
                      >
                        {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : 
                        isPix ? 'Gerar PIX' : 'Continuar para Pagamento'}
                        {!loading && !isPix && <ArrowRight className="w-5 h-5 ml-2" />}
                      </Button>
                    </div>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.div 
                    key="step2"
                    initial={{ opacity: 0, filter: 'blur(10px)', x: -20 }}
                    animate={{ opacity: 1, filter: 'blur(0px)', x: 0 }}
                    exit={{ opacity: 0, filter: 'blur(10px)', x: 20 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-3"
                  >
                    <CreditCardPreview 
                       name={formData.cardName}
                       number={formData.cardNumber}
                       expiry={formData.cardExpiry}
                       cvc={formData.cardCvc}
                       isFlipped={isFlipped}
                    />

                    {/* Banner de Carteira Digital: Google Pay & Apple Pay (Opção C) */}
                    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-950 via-black to-zinc-950 p-3.5 shadow-lg backdrop-blur-md">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <div className="w-5 h-5 rounded-md bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                            <ShieldCheck className="w-3.5 h-3.5" />
                          </div>
                          <span className="text-[11px] font-black uppercase tracking-wider text-white">
                            Carteira Digital
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {/* Badge Google Pay */}
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[10px] font-bold text-white tracking-wide">
                            <span className="text-[#4285F4]">G</span>
                            <span className="text-[#EA4335]">o</span>
                            <span className="text-[#FBBC05]">o</span>
                            <span className="text-[#4285F4]">g</span>
                            <span className="text-[#34A853]">l</span>
                            <span className="text-[#EA4335]">e</span>
                            <span className="ml-0.5 text-zinc-300">Pay</span>
                          </span>
                          {/* Badge Apple Pay */}
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[10px] font-bold text-white tracking-wide">
                            <span className="text-white text-xs"></span>
                            <span className="text-zinc-300">Pay</span>
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] leading-relaxed text-zinc-400">
                        Preenchimento automático com 1 toque via biometria dos cartões salvos no seu aparelho.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          cardNumberInputRef.current?.focus();
                          haptic.selection();
                        }}
                        className="mt-2.5 w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/30 text-xs font-bold text-primary active:scale-[0.98] transition-all"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Puxar Cartão da Carteira Digital</span>
                      </button>
                    </div>

                    {/* Seleção de Parcelamento em 1º Lugar antes dos dados do cartão */}
                    {(activePlan === 'anual' || activePlan.startsWith('vitalicio')) && (
                      <div className="space-y-1.5 p-3 rounded-2xl bg-primary/10 border border-primary/30">
                        <Label className="text-xs font-black text-primary uppercase tracking-wider flex items-center justify-between">
                          <span>Opção de Parcelamento</span>
                        </Label>
                        <div className="relative">
                          <select 
                            value={installmentCount}
                            onChange={(e) => setInstallmentCount(Number(e.target.value))}
                            onFocus={(e) => { setIsFlipped(false); handleFocus(e); }}
                            className="w-full h-12 rounded-xl bg-black/60 border border-white/20 focus:border-primary focus:ring-1 focus:ring-primary font-bold px-3 text-sm appearance-none outline-none backdrop-blur-md transition-all text-white cursor-pointer"
                          >
                          {Array.from({ length: isVitalicioPromocional(activePlan) ? MAX_PARCELAS_VITALICIO_PROMOCIONAL : (isVitalicio(activePlan) ? MAX_PARCELAS_VITALICIO : MAX_PARCELAS_ANUAL) }, (_, idx) => idx + 1).map(num => {
                            const details = getInstallmentDetails(num);
                            return (
                              <option key={num} value={num} className="bg-zinc-900 text-white font-medium py-1">
                                {details.label}
                              </option>
                            );
                          })}
                          </select>
                          <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary pointer-events-none" />
                        </div>
                      </div>
                    )}

                    <form 
                      id="payment-cc-form"
                      name="payment-cc-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        processCheckout();
                      }}
                      autoComplete="on"
                      className="space-y-3"
                    >
                      <div className="space-y-1">
                        <Label htmlFor="cardnumber" className="text-[10px] font-bold text-muted-foreground flex items-center gap-1 uppercase tracking-wider">
                          <CreditCard className="w-3 h-3"/> Número do Cartão
                        </Label>
                        <Input 
                          ref={cardNumberInputRef}
                          id="cardnumber"
                          name="cardnumber"
                          value={formData.cardNumber} 
                          onChange={handleChange('cardNumber', maskCard)}
                          onFocus={(e) => { setIsFlipped(false); handleFocus(e); }}
                          placeholder="0000 0000 0000 0000" 
                          className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium font-mono text-sm backdrop-blur-md transition-all"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="cc-number"
                          autoCorrect="off"
                          spellCheck={false}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="ccname" className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider pl-1">Nome Impresso no Cartão</Label>
                        <Input 
                          id="ccname"
                          name="ccname"
                          value={formData.cardName} 
                          onChange={handleChange('cardName')}
                          onFocus={(e) => { setIsFlipped(false); handleFocus(e); }}
                          placeholder="JOAO S SILVA" 
                          className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium uppercase text-sm backdrop-blur-md transition-all"
                          autoComplete="cc-name"
                          autoCapitalize="characters"
                          autoCorrect="off"
                          spellCheck={false}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label htmlFor="ccexp" className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider pl-1">Validade</Label>
                          <Input 
                            id="ccexp"
                            name="ccexp"
                            value={formData.cardExpiry} 
                            onChange={handleChange('cardExpiry', maskExpiry)}
                            onFocus={(e) => { setIsFlipped(false); handleFocus(e); }}
                            placeholder="MM/AA" 
                            className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium font-mono text-sm backdrop-blur-md transition-all"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="cc-exp"
                            autoCorrect="off"
                            spellCheck={false}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="cvc" className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider pl-1">CVV</Label>
                          <Input 
                            id="cvc"
                            name="cvc"
                            value={formData.cardCvc} 
                            onChange={handleChange('cardCvc', maskCVC)}
                            onFocus={(e) => { setIsFlipped(true); handleFocus(e); }}
                            onBlur={() => setIsFlipped(false)}
                            placeholder="123" 
                            className="h-11 rounded-xl bg-black/40 border-white/10 focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary font-medium font-mono text-sm backdrop-blur-md transition-all"
                            type="password"
                            inputMode="numeric"
                            autoComplete="cc-csc"
                            maxLength={4}
                            autoCorrect="off"
                            spellCheck={false}
                          />
                        </div>
                      </div>

                      <div className="pt-4">
                        <Button 
                          type="submit"
                          disabled={loading}
                          className="w-full h-12 rounded-xl font-black bg-primary hover:bg-primary/90 text-white text-sm transition-all active:opacity-70 shadow-[0_8px_30px_rgba(224,31,71,0.4)]"
                        >
                          {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : 'Confirmar Assinatura'}
                          {!loading && <CheckCircle2 className="w-5 h-5 ml-2" />}
                        </Button>
                      </div>
                    </form>
                  </motion.div>
                )}

                {step === 3 && pixData && (
                  <motion.div 
                    key="step3"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col items-center justify-center space-y-6 pt-4"
                  >
                    <div className="w-64 h-64 bg-white p-3 rounded-[2rem] border-4 shadow-2xl relative overflow-hidden" style={{ borderColor: pixExpired ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.2)' }}>
                      <div className="absolute inset-0 bg-emerald-500/5 mix-blend-overlay"></div>
                      <img src={`data:image/jpeg;base64,${pixData.qrCode}`} alt="QR Code PIX" className={`w-full h-full object-contain relative z-10 transition-opacity duration-300 ${pixExpired ? 'opacity-20' : ''}`} />
                      {pixExpired && (
                        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/60 rounded-[1.75rem]">
                          <Clock className="w-10 h-10 text-red-400 mb-2" />
                          <span className="text-red-400 font-black text-sm uppercase tracking-wider">Expirado</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="text-center space-y-2">
                      <h4 className={`font-display font-black text-2xl tracking-tight ${pixExpired ? 'text-red-400' : 'text-emerald-500'}`}>
                        {pixExpired ? 'QR Code Expirado' : 'PIX Gerado com Sucesso'}
                      </h4>
                      <p className="text-sm font-medium text-muted-foreground px-4">
                        {pixExpired
                          ? 'O código expirou. Gere um novo QR Code com um clique abaixo.'
                          : 'Escaneie o QR code ou copie a chave abaixo para finalizar sua assinatura em poucos segundos.'}
                      </p>
                      {!pixExpired && (
                        <p className="text-[12px] font-medium text-emerald-400 mt-2 bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 rounded-lg mx-6 leading-tight">
                          Pode fechar esta tela ou o app. O acesso será liberado automaticamente após a compensação.
                        </p>
                      )}
                      {!pixExpired && (
                        <div className="inline-flex items-center justify-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono font-bold text-lg px-4 py-1.5 rounded-full mt-2 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
                          <Clock className="w-4 h-4 shrink-0" />
                          <span>Expira em {formatTime(pixTimeLeft)}</span>
                        </div>
                      )}
                    </div>

                    {pixExpired ? (
                      <Button
                        onClick={handleRegeneratePixQr}
                        disabled={loading}
                        className="w-full h-14 rounded-2xl font-black bg-primary hover:bg-primary/90 text-white text-base transition-transform active:opacity-70 shadow-[0_8px_30px_rgba(224,31,71,0.4)] flex items-center justify-center gap-2"
                      >
                        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <RefreshCw className="w-5 h-5" />}
                        {loading ? 'Gerando...' : 'Gerar Novo QR Code PIX'}
                      </Button>
                    ) : (
                      <Button onClick={copyPix} variant="outline" className="w-full h-14 rounded-2xl font-bold border-2 border-white/10 bg-black/30 backdrop-blur-md hover:bg-black/50 flex items-center gap-2 text-base shadow-xl">
                        <Copy className="w-5 h-5" />
                        Copiar Código PIX
                      </Button>
                    )}
                    
                    {!pixExpired && (
                      <div className="pt-4 w-full">
                         <Button 
                           onClick={handleVerifyPayment}
                           disabled={verifyingPayment || verifyCooldown > 0}
                           className="w-full bg-primary hover:bg-primary/90 text-white font-black h-14 rounded-2xl text-base transition-transform active:opacity-70 shadow-[0_10px_30px_rgba(224,31,71,0.3)]"
                         >
                           {verifyingPayment ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Clock className="w-5 h-5 mr-2" />}
                           {verifyingPayment ? 'Verificando...' : verifyCooldown > 0 ? `Aguarde ${verifyCooldown}s para verificar` : 'Já realizei o pagamento'}
                         </Button>
                      </div>
                    )}
                  </motion.div>
                )}

                {step === 4 && (
                  <motion.div 
                    key="step4"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-col items-center justify-center space-y-8 pt-10 pb-8 min-h-[400px]"
                  >
                    <div className="relative">
                      <div className="absolute inset-0 bg-emerald-500/20 blur-2xl rounded-full animate-pulse" />
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 200, damping: 15 }}
                      >
                        <CheckCircle2 className="w-32 h-32 text-emerald-500 relative z-10" />
                      </motion.div>
                    </div>
                    
                    <div className="text-center space-y-3">
                      <motion.h2 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="text-2xl font-black text-white tracking-widest uppercase"
                      >
                        Pagamento Confirmado!
                      </motion.h2>
                      <motion.p 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        className="text-muted-foreground font-medium max-w-xs mx-auto"
                      >
                        Seu acesso premium foi liberado com sucesso. Bem-vindo ao ecossistema!
                      </motion.p>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};




