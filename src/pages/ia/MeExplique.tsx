import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  BookOpen,
  BookA,
  MessageSquare,
  Scale,
  Sparkles,
  Crown,
  AlertTriangle,
  ArrowRight,
  Mic,
} from 'lucide-react';

import { useTrackArea } from '@/hooks/useTrackArea';
import { useMeExpliqueCota } from '@/hooks/useMeExpliqueCota';
import { haptic } from '@/lib/nativeHaptics';

import ShapeGrid from '@/components/ui/ShapeGrid';
import { MeExpliqueHubHeader } from '@/components/meExplique/MeExpliqueHubHeader';
import { MeExpliqueCameraView } from '@/components/meExplique/views/MeExpliqueCameraView';
import { MeExpliqueLivrosView } from '@/components/meExplique/views/MeExpliqueLivrosView';
import { MeExpliqueTermosView } from '@/components/meExplique/views/MeExpliqueTermosView';
import { MeExpliqueLivreView } from '@/components/meExplique/views/MeExpliqueLivreView';
import { MeExpliqueLeisView } from '@/components/meExplique/views/MeExpliqueLeisView';
import PremiumGate from '@/components/PremiumGate';
import AssistenteOverlay from '@/components/vademecum/overlays/AssistenteOverlay';

export type ModoMeExplique = 'hub' | 'camera' | 'livros' | 'termos' | 'livre' | 'leis';

const SUGESTOES_RAPIDAS = [
  'Diferença entre roubo e furto',
  'O que é legítima defesa?',
  'Art. 5º da Constituição',
];

export default function MeExplique() {
  useTrackArea('me_explique_hub');
  const navigate = useNavigate();
  const voltar = () => navigate('/');
  const [searchParams, setSearchParams] = useSearchParams();

  const cota = useMeExpliqueCota();
  const [gateAberto, setGateAberto] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [duvidaInicial, setDuvidaInicial] = useState('');
  const [promptLivre, setPromptLivre] = useState<string | undefined>(undefined);

  const modoUrl = searchParams.get('modo') as ModoMeExplique | null;
  const [modoAtual, setModoAtual] = useState<ModoMeExplique>(() => modoUrl || 'hub');

  useEffect(() => {
    document.title = 'Tutor — Direito Prime';
  }, []);

  useEffect(() => {
    if (modoUrl && modoUrl !== modoAtual) {
      setModoAtual(modoUrl);
    }
  }, [modoUrl, modoAtual]);

  const navegarModo = (modo: ModoMeExplique, promptPersonalizado?: string) => {
    haptic.selection();
    if (cota.limiteAtingido && modo !== 'hub') {
      cota.setLimiteModalAberto(true);
      return;
    }
    setPromptLivre(promptPersonalizado);
    setModoAtual(modo);
    if (modo === 'hub') {
      searchParams.delete('modo');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ modo }, { replace: true });
    }
  };

  const iniciarExplicacaoDireta = (texto: string) => {
    const clean = texto.trim();
    if (!clean) {
      navegarModo('livre');
      return;
    }
    const prompt = `Olá Tutor! Quero entender de forma bem simples e direta: "${clean}". Pode me explicar passo a passo como se estivéssemos conversando, com um exemplo prático?`;
    navegarModo('livre', prompt);
  };

  if (modoAtual === 'camera') {
    return <MeExpliqueCameraView onVoltar={() => navegarModo('hub')} />;
  }
  if (modoAtual === 'livros') {
    return <MeExpliqueLivrosView onVoltar={() => navegarModo('hub')} />;
  }
  if (modoAtual === 'termos') {
    return <MeExpliqueTermosView onVoltar={() => navegarModo('hub')} />;
  }
  if (modoAtual === 'livre') {
    return (
      <MeExpliqueLivreView
        promptInicialPersonalizado={promptLivre}
        onVoltar={() => navegarModo('hub')}
      />
    );
  }
  if (modoAtual === 'leis') {
    return <MeExpliqueLeisView onVoltar={() => navegarModo('hub')} />;
  }

  return (
    <div className="min-h-dvh bg-[#0D0D0D] text-white flex flex-col pb-[calc(2rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))] selection:bg-amber-500 selection:text-black relative overflow-x-hidden">
      <div className="fixed inset-0 pointer-events-none z-0">
        <ShapeGrid
          borderColor="rgba(255, 255, 255, 0.04)"
          squareSize={40}
          speed={0.8}
          direction="diagonal"
          className="w-full h-full"
        />
      </div>

      <MeExpliqueHubHeader
        titulo="Tutor"
        subtitulo="Explicação simples, direta e sem juridiquês"
        onVoltar={voltar}
      />

      <main className="relative z-10 flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6 flex flex-col justify-center">
        {/* Saudação minimalista + Caixa direta de pergunta */}
        <section className="space-y-4">
          <div className="space-y-1.5 text-center sm:text-left">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              O que você quer entender hoje?
            </h2>
            <p className="text-sm text-zinc-400">
              Pergunte por texto, voz ou escolha um assunto abaixo.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              iniciarExplicacaoDireta(duvidaInicial);
            }}
            className="rounded-2xl bg-zinc-900/90 border border-white/10 focus-within:border-primary/50 p-2 shadow-xl transition-colors"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={duvidaInicial}
                onChange={(e) => setDuvidaInicial(e.target.value)}
                placeholder="Ex: O que é habeas corpus? Ou Art. 121..."
                aria-label="Digite o que deseja que o Tutor explique"
                className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm sm:text-[15px] text-white placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 min-h-[44px] px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-primary/25 active:scale-95 transition cursor-pointer"
              >
                <span>Explicar</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 px-2 pt-2 pb-1 border-t border-white/[0.06] mt-1">
              {SUGESTOES_RAPIDAS.map((sugestao) => (
                <button
                  key={sugestao}
                  type="button"
                  onClick={() => iniciarExplicacaoDireta(sugestao)}
                  className="text-[11px] font-medium text-zinc-300 hover:text-white bg-white/[0.05] hover:bg-white/10 border border-white/[0.06] rounded-full px-2.5 py-1 transition cursor-pointer"
                >
                  {sugestao}
                </button>
              ))}
            </div>
          </form>
        </section>

        {/* 4 modos diretos em grid limpo 2x2 */}
        <section className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 px-1">
            Ou escolha como aprender
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {[
              {
                id: 'livre' as const,
                icon: Mic,
                title: 'Conversa ao Vivo',
                desc: 'Fale por voz ou texto',
                color: '#34D399',
              },
              {
                id: 'leis' as const,
                icon: Scale,
                title: 'Leis & Artigos',
                desc: 'Explicar Vade Mecum',
                color: '#60A5FA',
              },
              {
                id: 'termos' as const,
                icon: BookA,
                title: 'Termos Jurídicos',
                desc: 'Sem juridiquês',
                color: '#FACC15',
              },
              {
                id: 'camera' as const,
                icon: Camera,
                title: 'Mostrar Câmera',
                desc: 'Aponte livro ou prova',
                color: '#F87171',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navegarModo(item.id)}
                  className="group min-h-[76px] p-3.5 rounded-2xl bg-zinc-900/70 hover:bg-zinc-800/80 border border-white/[0.07] hover:border-white/15 flex items-center gap-3 text-left transition active:scale-[0.98] cursor-pointer"
                >
                  <div
                    className="w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center shrink-0"
                    style={{ color: item.color }}
                  >
                    <Icon className="w-5 h-5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-white truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">{item.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Atalhos secundários discretos */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-1">
            <button
              type="button"
              onClick={() => navegarModo('livros')}
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] flex items-center justify-center gap-2 text-xs font-semibold text-zinc-300 hover:text-white transition cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-purple-400 shrink-0" />
              <span className="truncate">Livros da Biblioteca</span>
            </button>
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                setChatOpen(true);
              }}
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] flex items-center justify-center gap-2 text-xs font-semibold text-zinc-300 hover:text-white transition cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="truncate">Chat Jurídico</span>
            </button>
          </div>
        </section>
      </main>

      {/* Modal de Limite de Tempo Compartilhado */}
      <AnimatePresence>
        {cota.limiteModalAberto && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="w-full max-w-md rounded-3xl border border-amber-500/30 bg-zinc-900 p-6 text-center space-y-4 shadow-2xl"
            >
              <div className="w-16 h-16 rounded-full bg-amber-500/20 text-amber-400 mx-auto flex items-center justify-center">
                <AlertTriangle className="w-8 h-8" />
              </div>

              <div>
                <h3 className="text-xl font-black text-white">Tempo Limite Atingido</h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  {cota.isPremium
                    ? 'Você utilizou seus 5 minutos diários do Tutor. Volte amanhã para mais explicações!'
                    : 'Você concluiu o teste gratuito de 1 minuto do Tutor. Torne-se um Assinante PRIME para liberar 5 minutos por dia!'}
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                {!cota.isPremium && (
                  <button
                    type="button"
                    onClick={() => {
                      cota.setLimiteModalAberto(false);
                      setGateAberto(true);
                    }}
                    className="w-full h-12 rounded-2xl bg-amber-500 text-black font-black text-sm shadow-md hover:bg-amber-400 active:opacity-70 transition-all flex items-center justify-center gap-2"
                  >
                    <Crown className="w-4 h-4" /> Assinar o PRIME
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => cota.setLimiteModalAberto(false)}
                  className="w-full h-11 rounded-2xl border border-white/20 text-white font-bold text-xs hover:bg-white/10 transition-colors"
                >
                  Entendi
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <PremiumGate
        open={gateAberto}
        onClose={() => setGateAberto(false)}
        feature="explicacao"
        title="Tutor Ilimitado Diário"
        description="Libere 5 minutos diários com IA em todas as modalidades do Tutor."
      />

      <AssistenteOverlay open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}
