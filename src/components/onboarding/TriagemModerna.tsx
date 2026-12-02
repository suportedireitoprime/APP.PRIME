import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowLeft, 
  ArrowRight, 
  Check, 
  Sparkles,
  GraduationCap,
  Scale,
  Landmark,
  Briefcase
} from 'lucide-react';
import { haptic } from '@/lib/nativeHaptics';
import ShapeGrid from '@/components/ui/ShapeGrid';
import horusAsset from '@/assets/horus/horus-star.webp';

import historia1 from '@/assets/onboarding/historia_direito_1.webp';
import historia2 from '@/assets/onboarding/historia_direito_2.webp';
import historia3 from '@/assets/onboarding/historia_direito_3.webp';
import story1Filosofo from '@/assets/onboarding/story_1_filosofo.webp';
import story2Doutrina from '@/assets/onboarding/story_2_doutrina.webp';
import story3Ia from '@/assets/onboarding/story_3_ia.webp';
import story4Socrates from '@/assets/onboarding/story_4_socrates.webp';
import story4Voce from '@/assets/onboarding/story_4_voce.webp';

import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useSubscription } from '@/hooks/useSubscription';
import { PRECO_MENSAL, PRECO_ANUAL, PRECO_VITALICIO, brl, parcelamento } from '@/lib/precos';
import { Crown, Zap, ShieldCheck } from 'lucide-react';
import confetti from 'canvas-confetti';
import { playAchievementSound } from '@/hooks/useFeedbackSound';
export type CadastroResult = {
  persona: 'faculdade' | 'oab' | 'concurso' | 'advogado' | null;
  personaLabel: string | null;
  faixa: string | null;
  nome: string;
  areas?: string[];
  interesses?: string[];
  dores?: string[];
  whatsapp?: string | null;
};
export interface TriagemModernaProps {
  initialName?: string;
  onComplete: (data: CadastroResult) => void;
  previewMode?: boolean;
}

const INTRO_SCREENS = [
  {
    image: historia1,
    title: 'As Origens da Justiça',
    text: 'Na antiguidade, o Direito começou como regras e tradições para manter a ordem nas primeiras civilizações.',
  },
  {
    image: historia2,
    title: 'Os Primeiros Códigos',
    text: 'De Hamurábi aos Romanos, a humanidade passou a codificar suas leis, transformando a vontade em ciência jurídica.',
  },
  {
    image: historia3,
    title: 'A Evolução da Doutrina',
    text: 'Ao longo dos séculos, grandes pensadores aprimoraram a argumentação e a equidade, moldando a Justiça.',
  },
  {
    image: story1Filosofo,
    title: 'O Desafio Moderno',
    text: 'Hoje, o volume de leis é colossal. O desafio não é mais encontrar a lei, mas compreendê-la com agilidade.',
  },
  {
    image: story4Socrates,
    title: 'O Caminho da Aprovação',
    text: 'A jornada jurídica exige foco absoluto. Você precisa das ferramentas corretas para chegar lá.',
  },
  {
    image: story2Doutrina,
    title: 'Vá Direto ao Ponto',
    text: 'Chega de teoria cansativa e manuais densos. Absorva apenas o que realmente importa.',
  },
  {
    image: story3Ia,
    title: 'A Era da Inteligência',
    text: 'Tire dúvidas em segundos, estude com resumos de alta performance e resolva questões com precisão.',
  },
  {
    image: story4Voce,
    title: 'Seu Legado Começa Agora',
    text: 'Você está pronto para elevar seu nível e dominar o Direito de forma inteligente?',
  },
];

const PERSONAS = [
  { id: 'faculdade', label: 'Faculdade e OAB', icon: GraduationCap, color: 'text-blue-400', bg: 'bg-blue-400/10' },
  { id: 'concurso', label: 'Concurseiro', icon: Landmark, color: 'text-amber-400', bg: 'bg-amber-400/10' },
  { id: 'advogado', label: 'Advogado', icon: Briefcase, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
] as const;

const FAIXAS = ['18 a 24 anos', '25 a 30 anos', '31 a 40 anos', '41 anos ou mais'];

const staggerContainer = {
  hidden: { opacity: 0, x: 20 },
  show: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.28,
      staggerChildren: 0.1,
    },
  },
  exit: { opacity: 0, x: -20, transition: { duration: 0.2 } },
};

const staggerItem = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
};

export default function TriagemModerna({ initialName = '', onComplete, previewMode = false }: TriagemModernaProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const navigate = useNavigate();
  const [planoSelecionado, setPlanoSelecionado] = useState<'anual' | 'vitalicio' | 'mensal'>('anual');
  const { isPremium, isTrial } = useSubscription();
  const [isUnlockingTrial, setIsUnlockingTrial] = useState(false);
  const [unlockStep, setUnlockStep] = useState(0);

  const concluirComDados = React.useCallback(() => {
    haptic.success();
    const currentPersona = personaRef.current;
    const selectedPersonaObj = PERSONAS.find(p => p.id === currentPersona);

    onCompleteRef.current?.({
      persona: currentPersona || 'oab',
      personaLabel: selectedPersonaObj?.label || 'Direito',
      faixa: faixaRef.current || '25 a 30 anos',
      nome: nomeRef.current.trim() || 'Doutor(a)',
      areas: ['Direito Constitucional'],
      interesses: ['leis', 'leis-comentadas', 'questoes', 'resumos'],
      dores: [],
      whatsapp: null,
    });
  }, []);

  const handleIniciarDegustacao = React.useCallback(() => {
    try { haptic.impact('medium'); } catch {}
    try { localStorage.setItem('direitoprime:trial_started', new Date().toISOString()); } catch {}
    setIsUnlockingTrial(true);

    // Efeito sonoro de conquista + feedback tátil sincronizados com a revelação da coroa dourada
    const soundTimer = setTimeout(() => {
      try {
        playAchievementSound();
        haptic.success();
      } catch {}
    }, 180);

    // Confetti de celebração em cascata
    try {
      confetti({
        particleCount: 75,
        spread: 75,
        origin: { y: 0.52 },
        colors: ['#F59E0B', '#FBBF24', '#FFFFFF', '#E11D48'],
      });
    } catch {}

    const t1 = setTimeout(() => {
      try { haptic.impact('light'); } catch {}
      setUnlockStep(1);
    }, 600);

    const t2 = setTimeout(() => {
      try { haptic.impact('medium'); } catch {}
      setUnlockStep(2);
      try {
        confetti({
          particleCount: 50,
          spread: 85,
          origin: { y: 0.5 },
          colors: ['#F59E0B', '#FBBF24', '#FFFFFF'],
        });
      } catch {}
    }, 1300);

    const t3 = setTimeout(() => {
      concluirComDados();
    }, 2200);

    return () => {
      clearTimeout(soundTimer);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [concluirComDados]);
  const [introIndex, setIntroIndex] = useState(0);
  const [nome, setNome] = useState(initialName || '');
  const [faixa, setFaixa] = useState('');
  const [persona, setPersona] = useState<'faculdade' | 'concurso' | 'advogado' | null>(null);
  const [calculatingPhase, setCalculatingPhase] = useState(0);

  // Pré-carregamento da próxima imagem para carregamento 0ms
  useEffect(() => {
    if (step === 1 && introIndex < INTRO_SCREENS.length - 1) {
      const img = new Image();
      img.src = INTRO_SCREENS[introIndex + 1].image;
    }
  }, [step, introIndex]);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const personaRef = useRef(persona);
  personaRef.current = persona;
  const faixaRef = useRef(faixa);
  faixaRef.current = faixa;
  const nomeRef = useRef(nome);
  nomeRef.current = nome;

  // Animação de análise neural da IA no Step 4
  useEffect(() => {
    if (step !== 4) return;

    let isFinished = false;
    const finishStep = () => {
      if (isFinished) return;
      isFinished = true;
      haptic.success();
      setStep(5);
    };

    haptic.impact('medium');
    const t1 = setTimeout(() => setCalculatingPhase(1), 500);
    const t2 = setTimeout(() => setCalculatingPhase(2), 1100);
    const t3 = setTimeout(() => setCalculatingPhase(3), 1600);
    const t4 = setTimeout(() => finishStep(), 2200);

    const fallbackTimer = setTimeout(() => {
      finishStep();
    }, 2600);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(fallbackTimer);
    };
  }, [step]);

  const playSlideSound = () => {
    const audio = new Audio('/sounds/paper-slide.wav');
    audio.volume = 0.4;
    audio.play().catch(() => {});
  };

  const nextIntro = () => {
    haptic.impact('light');
    playSlideSound();
    if (introIndex < INTRO_SCREENS.length - 1) {
      setIntroIndex(prev => prev + 1);
    } else {
      setStep(2);
    }
  };

  const prevIntro = () => {
    haptic.impact('light');
    playSlideSound();
    if (introIndex > 0) {
      setIntroIndex(prev => prev - 1);
    }
  };

  const canContinue = 
    (step === 1) ||
    (step === 2 && nome.trim().length > 1 && faixa !== '') ||
    (step === 3 && persona !== null);

  const nextStep = React.useCallback(() => {
    if (!canContinue) return;
    haptic.impact('light');
    playSlideSound();
    setStep(prev => (Math.min(prev + 1, 4) as 1 | 2 | 3 | 4));
  }, [canContinue]);

  const prevStep = React.useCallback(() => {
    haptic.impact('light');
    playSlideSound();
    if (step === 2) {
      setStep(1);
    } else if (step === 3) {
      setStep(2);
    }
  }, [step]);

  return (
    <div className="fixed inset-0 z-[9999] bg-[#0A0C10] text-white flex flex-col overflow-hidden select-none">
      <div className="fixed inset-0 z-0 pointer-events-none opacity-25">
        <ShapeGrid
          speed={0.4}
          squareSize={44}
          direction="diagonal"
          borderColor="rgba(255, 255, 255, 0.05)"
          hoverFillColor="rgba(224, 31, 71, 0.1)"
          shape="square"
          hoverTrailAmount={4}
        />
      </div>

      {step < 4 && (
        <header className="relative z-20 w-full max-w-xl mx-auto px-4 pt-[calc(0.75rem+var(--sai-top,0px))] pb-2 flex flex-col gap-2">
          <div className="flex items-center justify-between min-h-[38px]">
            {/* Botão Voltar (padrão acessível e ergonômico) */}
            {((step === 1 && introIndex > 0) || step === 2 || step === 3) ? (
              <button
                type="button"
                onClick={step === 1 ? prevIntro : prevStep}
                aria-label="Voltar para tela anterior"
                className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white/80 hover:text-white transition-all active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
              </button>
            ) : (
              <div className="w-10 h-10" />
            )}

            {/* Contador de telas / progresso textual */}
            <span className="text-[11px] font-sans font-bold tracking-widest text-neutral-400 uppercase">
              {step === 1 ? `${introIndex + 1} de ${INTRO_SCREENS.length}` : `Etapa ${step - 1} de 2`}
            </span>

            {/* Ação rápida: Pular Introdução */}
            {step === 1 ? (
              <button
                type="button"
                onClick={() => {
                  haptic.selection();
                  setStep(2);
                }}
                className="text-[11px] font-bold text-neutral-400 hover:text-white uppercase tracking-wider px-2.5 py-1.5 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
              >
                Pular
              </button>
            ) : (
              <div className="w-10 h-10" />
            )}
          </div>

          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden relative">
            <motion.div
              className="h-full bg-gradient-to-r from-red-600 via-primary to-rose-500 rounded-full shadow-[0_0_12px_rgba(224,31,71,0.6)]"
              initial={false}
              animate={{ width: step === 1 ? `${((introIndex + 1) / INTRO_SCREENS.length) * 100}%` : `${(step / 3) * 100}%` }}
              transition={{ duration: 0.35, ease: 'easeInOut' }}
            />
          </div>
        </header>
      )}

      <main className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-[calc(6rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))] pt-[calc(1.5rem+var(--sai-top,env(safe-area-inset-top,0px)))] max-w-xl mx-auto w-full flex flex-col justify-start sm:justify-center">
        <AnimatePresence mode="wait">
          
          {/* PASSO 1: INTRO (Carrossel Persuasivo) */}
          {step === 1 && (
            <motion.div
              key={`intro-${introIndex}`}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center text-center space-y-6"
            >
              {/* Imagem vazada sem fundo, sem caixa e sem borda */}
              <div className="relative w-full max-w-[260px] sm:max-w-[280px] h-[230px] sm:h-[260px] flex items-center justify-center select-none pointer-events-none">
                {/* Glow suave e difuso atrás da imagem vazada animado */}
                <motion.div 
                  animate={{ scale: [1, 1.1, 1], opacity: [0.5, 0.8, 0.5] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-6 rounded-full bg-primary/20 blur-3xl pointer-events-none" 
                />
                
                {/* Wrapper para animação de entrada + img flutuando continuamente */}
                <motion.div
                  key={`img-container-${introIndex}`}
                  initial={{ scale: 0.88, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                  className="w-full h-full absolute inset-0 flex items-center justify-center"
                >
                  <motion.img 
                    animate={{ y: [0, -12, 0] }}
                    transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                    src={INTRO_SCREENS[introIndex].image} 
                    alt={INTRO_SCREENS[introIndex].title} 
                    className="w-full h-full object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.9)]"
                    style={
                      INTRO_SCREENS[introIndex].image.includes('.jpg') 
                        ? { maskImage: 'radial-gradient(circle, black 40%, transparent 75%)', WebkitMaskImage: 'radial-gradient(circle, black 40%, transparent 75%)' } 
                        : {}
                    }
                  />
                </motion.div>
              </div>

              {introIndex === INTRO_SCREENS.length - 1 ? (
                <div className="flex flex-col items-center justify-center gap-1 w-full px-2 mt-2">
                  <h1 className="font-serif italic font-bold text-[36px] sm:text-[40px] text-white tracking-tight leading-none drop-shadow-lg whitespace-nowrap mb-1">
                    Estudos Jurídicos
                  </h1>
                  <span className="font-sans font-bold text-white/90 text-[11px] sm:text-xs tracking-[0.3em] uppercase drop-shadow-md whitespace-nowrap mb-6">
                    Uso Profissional
                  </span>
                  
                  <div className="flex items-center gap-3">
                    <div className="w-[2px] h-9 bg-white/40 rounded-full"></div>
                    <p className="font-serif italic text-white/90 text-sm sm:text-base text-left leading-tight">
                      Domine as leis,<br/>imponha respeito.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 px-2 mt-2">
                  <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight uppercase tracking-wider font-body">
                    {INTRO_SCREENS[introIndex].title}
                  </h1>
                  {INTRO_SCREENS[introIndex].text && (
                    <p className="text-sm sm:text-base text-neutral-300 font-medium leading-relaxed max-w-sm mx-auto">
                      {INTRO_SCREENS[introIndex].text}
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* PASSO 2: NOME E IDADE */}
          {step === 2 && (
            <motion.div
              key="step2"
              variants={staggerContainer}
              initial="hidden"
              animate="show"
              exit="exit"
              className="space-y-6 pt-4 flex flex-col h-full justify-center pb-12"
            >
              <motion.div variants={staggerItem} className="space-y-1 text-center">
                <span className="text-[11px] font-bold tracking-widest text-primary uppercase">
                  ETAPA 1 • PERFIL
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-white leading-snug tracking-normal">
                  Como devemos chamar você?
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 max-w-sm mx-auto leading-relaxed">
                  Confirme seu nome e selecione sua faixa etária.
                </p>
              </motion.div>

              <motion.div variants={staggerItem} className="pt-2">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-neutral-300 ml-1">Seu Nome</label>
                    <input
                      type="text"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && canContinue) {
                          e.preventDefault();
                          nextStep();
                        }
                      }}
                      autoComplete="name"
                      autoCapitalize="words"
                      enterKeyHint="done"
                      placeholder="Ex: João Silva"
                      className="w-full bg-neutral-900/80 border border-white/10 text-white placeholder-white/30 rounded-xl px-4 py-3.5 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all font-medium"
                    />
                  </div>

                  <div className="space-y-1.5 pt-2">
                    <label className="text-sm font-semibold text-neutral-300 ml-1">Faixa Etária</label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {FAIXAS.map(f => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => {
                            haptic.selection();
                            setFaixa(f);
                          }}
                          className={`py-3 px-3 min-h-[48px] flex items-center justify-center rounded-xl text-[13px] font-bold transition-all active:scale-[0.98] ${
                            faixa === f
                              ? 'bg-primary text-white border border-primary/40 shadow-[0_0_15px_rgba(224,31,71,0.3)]'
                              : 'bg-neutral-900/80 border border-white/10 text-neutral-400 hover:border-white/20 hover:text-white'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}

          {/* PASSO 3: FOCO/PERSONA */}
          {step === 3 && (
            <motion.div
              key="step3"
              variants={staggerContainer}
              initial="hidden"
              animate="show"
              exit="exit"
              className="space-y-6 pt-4 h-full flex flex-col"
            >
              <motion.div variants={staggerItem} className="space-y-1 text-center">
                <span className="text-[11px] font-bold tracking-widest text-primary uppercase">
                  ETAPA 2 • SEU OBJETIVO
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-white leading-snug tracking-normal">
                  Quem é você?
                </h1>
                <p className="text-xs sm:text-sm text-neutral-400 max-w-sm mx-auto leading-relaxed">
                  Personalizaremos o ambiente para a sua necessidade.
                </p>
              </motion.div>

              <div className="flex-1 flex flex-col gap-3 pt-2">
                {PERSONAS.map(p => {
                  const Icon = p.icon;
                  const isSelected = persona === p.id;
                  return (
                    <motion.button
                      variants={staggerItem}
                      key={p.id}
                      type="button"
                      onClick={() => {
                        haptic.selection();
                        setPersona(p.id);
                      }}
                      className={`w-full relative flex items-center gap-4 text-left p-4 min-h-[48px] rounded-2xl border-2 transition-all duration-200 overflow-hidden cursor-pointer active:scale-[0.98] ${
                        isSelected
                          ? 'border-primary bg-primary/20 shadow-[0_0_24px_rgba(224,31,71,0.25)] ring-1 ring-primary'
                          : 'border-white/10 bg-neutral-900/60 hover:border-white/20'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isSelected ? 'bg-primary text-white shadow-md' : `${p.bg} ${p.color}`}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0 pr-6 flex items-center">
                        <h3 className="font-display font-black text-lg uppercase tracking-normal text-white/95 truncate">
                          {p.label}
                        </h3>
                      </div>
                      {isSelected && (
                        <div className="absolute right-4 w-6 h-6 rounded-full bg-primary flex items-center justify-center shadow">
                          <Check className="w-4 h-4 text-white stroke-[3]" />
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Antigo Passo 3 removido, pois foi mesclado com o Passo 2 */}

          {/* PASSO 4: ANÁLISE COM IA */}
          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className="flex flex-col items-center justify-center text-center py-12 space-y-6 h-full"
            >
              <div className="relative w-24 h-24">
                <motion.div
                  className="absolute inset-0 rounded-full border-4 border-primary/20 border-t-primary"
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                />
                <div className="absolute inset-2 rounded-full bg-neutral-900 border border-white/10 flex items-center justify-center shadow-2xl">
                  <img src={horusAsset} alt="Horus" className="w-10 h-10 object-contain drop-shadow-md animate-pulse" />
                </div>
              </div>

              <div className="space-y-2 max-w-sm">
                <h3 className="font-extrabold text-xl sm:text-2xl text-white tracking-wide uppercase">
                  Liberando Seu Acesso...
                </h3>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={calculatingPhase}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    className="text-xs sm:text-sm text-neutral-400 font-medium min-h-[2.5rem]"
                  >
                    {calculatingPhase === 0 && 'Analisando perfil e momento jurídico...'}
                    {calculatingPhase === 1 && `Configurando Vade Mecum inteligente...`}
                    {calculatingPhase === 2 && `Preparando promoção de boas vindas...`}
                    {calculatingPhase === 3 && 'Tudo pronto! Entrando na plataforma...'}
                  </motion.p>
                </AnimatePresence>
              </div>

              <div className="w-48 h-1 bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-primary"
                  initial={{ width: '0%' }}
                  animate={{ width: `${(calculatingPhase + 1) * 25}%` }}
                  transition={{ duration: 0.4 }}
                />
              </div>
            </motion.div>
          )}

          {/* PASSO 5: ESCOLHA DE PLANOS OU INICIAR 3 DIAS GRÁTIS */}
          {step === 5 && (
            <motion.div
              key="step5"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-4 pb-20 pt-2 sm:pt-4 w-full my-auto"
            >
              <div className="text-center space-y-2 px-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-[10px] sm:text-[11px] font-sans font-bold tracking-widest uppercase text-amber-300 shadow-sm">
                  <span>ACESSO GRATUITO • LIBERADO</span>
                </div>
                <h3 className="font-extrabold text-2xl sm:text-3xl text-white tracking-tight leading-tight">
                  Parabéns, {nome.trim() || 'Doutor(a)'}!
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed max-w-sm mx-auto">
                  Comece gratuitamente com acesso a todas as leis e amostras do acervo, ou assine para liberar tudo sem limites.
                </p>
              </div>

              {/* 3 Planos Oficiais */}
              <div className="grid grid-cols-1 gap-2.5 max-w-md mx-auto pt-1">
                {/* Plano Anual - Mais Popular */}
                <div
                  onClick={() => { haptic.selection(); setPlanoSelecionado('anual'); }}
                  className={`relative p-3.5 sm:p-4 rounded-2xl cursor-pointer transition-all border ${
                    planoSelecionado === 'anual'
                      ? 'bg-neutral-900 border-primary ring-1 ring-primary/60 shadow-[0_4px_25px_rgba(224,31,71,0.25)]'
                      : 'bg-neutral-950/70 border-white/10 hover:border-white/20'
                  }`}
                >
                  <span className="absolute -top-2.5 right-4 bg-primary text-primary-foreground font-black text-[9px] uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-md">
                    Mais Escolhido
                  </span>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        planoSelecionado === 'anual' ? 'border-primary bg-primary text-primary-foreground' : 'border-white/30'
                      }`}>
                        {planoSelecionado === 'anual' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
                          Plano Anual
                        </h4>
                        <p className="text-[11px] text-neutral-400">
                          {parcelamento(6, PRECO_ANUAL).parcelas}x de {brl(parcelamento(6, PRECO_ANUAL).parcela)} ou {brl(PRECO_ANUAL)}/ano
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-black text-base text-white font-mono">
                        {brl(PRECO_ANUAL)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Plano Vitalício - Melhor Valor */}
                <div
                  onClick={() => { haptic.selection(); setPlanoSelecionado('vitalicio'); }}
                  className={`relative p-3.5 sm:p-4 rounded-2xl cursor-pointer transition-all border ${
                    planoSelecionado === 'vitalicio'
                      ? 'bg-neutral-900 border-amber-500 ring-1 ring-amber-500/60 shadow-[0_4px_25px_rgba(245,158,11,0.25)]'
                      : 'bg-neutral-950/70 border-white/10 hover:border-white/20'
                  }`}
                >
                  <span className="absolute -top-2.5 right-4 bg-amber-500 text-slate-950 font-black text-[9px] uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-md">
                    Acesso Único
                  </span>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        planoSelecionado === 'vitalicio' ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-white/30'
                      }`}>
                        {planoSelecionado === 'vitalicio' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
                          Plano Vitalício
                        </h4>
                        <p className="text-[11px] text-neutral-400">
                          Pague uma única vez e nunca mais renove
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-black text-base text-white font-mono">
                        {brl(PRECO_VITALICIO)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Plano Mensal */}
                <div
                  onClick={() => { haptic.selection(); setPlanoSelecionado('mensal'); }}
                  className={`relative p-3.5 sm:p-4 rounded-2xl cursor-pointer transition-all border ${
                    planoSelecionado === 'mensal'
                      ? 'bg-neutral-900 border-white/50 ring-1 ring-white/30'
                      : 'bg-neutral-950/70 border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        planoSelecionado === 'mensal' ? 'border-white bg-white text-black' : 'border-white/30'
                      }`}>
                        {planoSelecionado === 'mensal' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-white">
                          Plano Mensal
                        </h4>
                        <p className="text-[11px] text-neutral-400">
                          Cobrado todo mês com cancelamento simples
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-black text-base text-white font-mono">
                        {brl(PRECO_MENSAL)}/mês
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Botões de Ação na Base: Iniciar 3 Dias Grátis vs Ver Planos */}
              <div className="pt-2 space-y-2.5 max-w-md mx-auto">
                <button
                  type="button"
                  onClick={handleIniciarDegustacao}
                  className="relative overflow-hidden w-full h-14 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm sm:text-base tracking-wider uppercase flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-[0_6px_25px_rgba(245,158,11,0.25)] cursor-pointer"
                >
                  <span>CONTINUAR NO PLANO GRATUITO</span>
                  <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    concluirComDados();
                    navigate(isPremium && !isTrial ? '/planos/ativos' : '/assinatura', { state: { selectedPlan: planoSelecionado } });
                  }}
                  className="w-full h-12 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/90 font-bold text-xs sm:text-sm tracking-wider uppercase flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer min-h-[48px]"
                >
                  <span>Ver Detalhes dos Planos</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* OVERLAY DE ANIMAÇÃO DE DESBLOQUEIO VIP */}
      <AnimatePresence>
        {isUnlockingTrial && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[10000] bg-black/92 backdrop-blur-2xl flex flex-col items-center justify-center p-6 text-center select-none"
          >
            {/* Halo de luz dourada pulsante */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: [1, 1.25, 1], opacity: [0.35, 0.65, 0.35] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute w-72 h-72 rounded-full bg-amber-500/20 blur-3xl pointer-events-none"
            />

            <div className="relative z-10 max-w-sm w-full flex flex-col items-center space-y-5">
              {/* Emblema central dourado com animação de desbloqueio */}
              <div className="relative">
                <motion.div
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 350, damping: 22 }}
                  className="w-24 h-24 rounded-3xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 p-[2px] shadow-[0_0_50px_rgba(245,158,11,0.5)] flex items-center justify-center"
                >
                  <div className="w-full h-full bg-[#120F09] rounded-[22px] flex items-center justify-center relative overflow-hidden">
                    <motion.div
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.2, duration: 0.4 }}
                    >
                      <Crown className="w-12 h-12 text-amber-400 stroke-[2.2] drop-shadow-[0_2px_12px_rgba(245,158,11,0.6)]" />
                    </motion.div>
                  </div>
                </motion.div>
              </div>

              {/* Títulos e mensagem persuasiva de liberação */}
              <div className="space-y-2">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-[11px] font-sans font-bold tracking-widest uppercase text-amber-300"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>ACESSO LIBERADO</span>
                </motion.div>

                <motion.h2
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                  className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
                >
                  Conta Pronta!
                </motion.h2>

                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 }}
                  className="text-xs sm:text-sm text-neutral-300 leading-relaxed max-w-xs mx-auto"
                >
                  {unlockStep === 0 && 'Desbloqueando acervo completo e Vade Mecum...'}
                  {unlockStep === 1 && 'Habilitando Inteligência Artificial e Audioaulas...'}
                  {unlockStep >= 2 && 'Tudo pronto! Entrando no Direito Prime...'}
                </motion.p>
              </div>

              {/* 3 Pills de Recursos Desbloqueados */}
              <div className="w-full space-y-2 pt-1">
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 }}
                  className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-neutral-200"
                >
                  <div className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                  <span className="font-medium text-left">Vade Mecum completo e Leis em Áudio</span>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.45 }}
                  className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-neutral-200"
                >
                  <div className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                  <span className="font-medium text-left">Tutor Jurídico IA e Horus 24 horas</span>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 }}
                  className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-neutral-200"
                >
                  <div className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                  <span className="font-medium text-left">Simulados, Questões e Flashcards</span>
                </motion.div>
              </div>

              {/* Barra de Progresso Dourada Suave */}
              <div className="w-48 h-1.5 bg-white/10 rounded-full overflow-hidden mt-2">
                <motion.div
                  className="h-full bg-gradient-to-r from-amber-500 via-amber-400 to-amber-300"
                  initial={{ width: '15%' }}
                  animate={{ width: unlockStep === 0 ? '45%' : unlockStep === 1 ? '85%' : '100%' }}
                  transition={{ duration: 0.6, ease: 'easeInOut' }}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {step < 4 && (
          <motion.footer 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-0 inset-x-0 z-30 p-4 bg-gradient-to-t from-[#0A0C10] via-[#0A0C10]/95 to-transparent pb-[calc(1.25rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))]"
          >
            <div className="max-w-xl mx-auto w-full">
              {step === 1 ? (
                <button
                  type="button"
                  onClick={nextIntro}
                  className={`btn-shine-loop relative overflow-hidden w-full h-14 rounded-2xl bg-primary text-primary-foreground font-bold text-base tracking-wider uppercase flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-[0_8px_30px_rgba(224,31,71,0.35)] cursor-pointer`}
                >
                  <span>{introIndex < 7 ? 'PRÓXIMO' : 'COMEÇAR AGORA'}</span>
                  <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={nextStep}
                  disabled={!canContinue}
                  className={`relative overflow-hidden w-full h-14 rounded-2xl font-bold text-base tracking-wider uppercase flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-lg cursor-pointer ${
                    canContinue 
                      ? 'bg-primary text-primary-foreground shadow-[0_8px_30px_rgba(224,31,71,0.35)] btn-shine-loop' 
                      : 'bg-white/10 text-white/40 cursor-not-allowed opacity-70'
                  }`}
                >
                  <span>{step === 3 ? 'FINALIZAR E LIBERAR ACESSO' : 'CONTINUAR'}</span>
                  <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                </button>
              )}
            </div>
          </motion.footer>
        )}
      </AnimatePresence>
    </div>
  );
}
