import { useState, useEffect, Suspense, startTransition } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Home,
  Target,
  NotebookPen,
  Brain,
  GraduationCap,
  ChevronRight,
  X,
  CheckSquare,
  Layers,
  ListChecks,
  FileText,
  Video,
  Headphones,
  Sparkles,
  BookOpen,
  BookMarked,
} from 'lucide-react';

import { haptic } from '@/lib/nativeHaptics';
import { useKeyboardHeight } from '@/hooks/useKeyboardListeners';
import { pushRecente } from '@/lib/leisRecentes';
import { startAppMetrics } from '@/lib/appMetrics';
import { usePrefetchProfileSummary } from '@/hooks/useProfileSummary';
import { tipoToSlug, leiToSlug } from '@/lib/legislacaoSlugs';
import { prefetchRoute, prefetchMainTabsIdle, type PrefetchKey } from '@/lib/routePrefetch';

const SideMenu = lazyWithRetry(() => import('@/components/vademecum/navigation/SideMenu'));
const SearchOverlay = lazyWithRetry(() => import('@/components/vademecum/overlays/SearchOverlay'));
const AssistenteOverlay = lazyWithRetry(() => import('@/components/vademecum/overlays/AssistenteOverlay'));

const PRATICAR_ITENS: Array<{
  id: string;
  label: string;
  desc: string;
  to: string;
  icon: typeof Target;
  colorClass: string;
  prefetch?: PrefetchKey;
}> = [
  { id: 'questoes', label: 'Questões', desc: 'Banco completo por matéria e banca', to: '/questoes', icon: CheckSquare, colorClass: 'text-emerald-400', prefetch: 'questoes' },
  { id: 'flashcards', label: 'Flashcards', desc: 'Memorização ativa com repetição espaçada', to: '/flashcards', icon: Layers, colorClass: 'text-amber-400', prefetch: 'flashcards' },
  { id: 'simulado', label: 'Simulado', desc: 'Provas completas e estatísticas', to: '/simulados', icon: ListChecks, colorClass: 'text-sky-400' },
  { id: 'licoes', label: 'Lições', desc: 'Estudo guiado artigo por artigo', to: '/lei-seca', icon: FileText, colorClass: 'text-violet-400', prefetch: 'leiSeca' },
];

const AULAS_ITENS: SheetNavItem[] = [
  { id: 'aulas-interativas', label: 'Aulas Interativas', desc: 'Aulas imersivas com prática e revisão guiada', to: '/aulas', icon: GraduationCap, colorClass: 'text-rose-400', prefetch: 'aulas', badge: 'Em alta' },
  { id: 'videoaulas', label: 'Videoaulas', desc: 'Aulas em vídeo organizadas por disciplina', to: '/videoaulas', icon: Video, colorClass: 'text-sky-400' },
];

const RESUMOS_ITENS: SheetNavItem[] = [
  { id: 'resumos-conceitual', label: 'Resumo Conceitual', desc: 'Síntese direta e estruturada por tópicos', to: '/resumos-juridicos?metodo=conceitos', icon: NotebookPen, colorClass: 'text-emerald-400', prefetch: 'resumosJuridicos' },
  { id: 'resumos-cornell', label: 'Método Cornell', desc: 'Tópicos, palavras-chave e resumo final', to: '/resumos-juridicos?metodo=cornell', icon: FileText, colorClass: 'text-amber-400', prefetch: 'resumosJuridicos' },
  { id: 'resumos-feynman', label: 'Método Feynman', desc: 'Explicação simples como para um leigo', to: '/resumos-juridicos?metodo=feynman', icon: GraduationCap, colorClass: 'text-sky-400', prefetch: 'resumosJuridicos' },
  { id: 'mapas-mentais', label: 'Mapas Mentais', desc: 'Esquemas visuais para revisão rápida', to: '/mapas-mentais', icon: Brain, colorClass: 'text-violet-400' },
];

const AUDIO_ITENS: SheetNavItem[] = [
  { id: 'audioaulas', label: 'Áudio Aulas', desc: 'Explicações jurídicas em áudio por tema', to: '/audioaulas', icon: Headphones, colorClass: 'text-rose-400' },
  { id: 'pilulas', label: 'Pílulas', desc: 'Áudios curtos e objetivos para revisão rápida', to: '/pilulas', icon: Sparkles, colorClass: 'text-amber-400' },
  { id: 'audiobooks', label: 'Audiobooks', desc: 'Livros jurídicos e obras clássicas narradas', to: '/audiobooks', icon: BookOpen, colorClass: 'text-sky-400' },
  { id: 'resumos-livros', label: 'Resumos de Livros', desc: 'Resumos narrados e comentados dos clássicos', to: '/bibliotecas/classicos', icon: BookMarked, colorClass: 'text-emerald-400' },
];

type SheetAreaKey = 'aulas' | 'praticar' | 'resumos' | 'audio';

interface SheetNavItem {
  id: string;
  label: string;
  desc: string;
  to: string;
  icon: typeof Target;
  colorClass: string;
  prefetch?: PrefetchKey;
  badge?: string;
}

interface BottomNavAreaSheetProps {
  open: boolean;
  area: SheetAreaKey;
  title: string;
  subtitle: string;
  tip: string;
  items: SheetNavItem[];
  onClose: () => void;
  onSelect: (area: SheetAreaKey, item: SheetNavItem) => void;
}

function BottomNavAreaSheet({
  open,
  area,
  title,
  subtitle,
  tip,
  items,
  onClose,
  onSelect,
}: BottomNavAreaSheetProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key={`${area}-backdrop`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            onClick={onClose}
            className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-[2px]"
          />
          <motion.div
            key={`${area}-sheet`}
            initial={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
            animate={prefersReducedMotion ? { opacity: 1 } : { y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : { type: 'spring', stiffness: 380, damping: 34, mass: 0.85 }
            }
            className="fixed bottom-0 left-0 right-0 z-[80] h-[80dvh] max-h-[80dvh] flex flex-col bg-[#141417] border-t border-white/10 rounded-t-3xl pb-[calc(1.25rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))] shadow-2xl md:max-w-lg md:mx-auto md:bottom-6 md:rounded-3xl md:border transform-gpu"
          >
            <div className="flex items-center justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/15" />
            </div>

            <div className="flex items-center justify-between px-5 pb-4 pt-1 shrink-0 border-b border-white/[0.06]">
              <div>
                <h3 className="font-display text-lg font-semibold text-white tracking-tight">{title}</h3>
                <p className="font-body text-xs text-white/50 mt-0.5">{subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  haptic.light();
                  onClose();
                }}
                aria-label={`Fechar ${title}`}
                className="w-11 h-11 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/80 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* Lista de opções */}
              <div>
                <p className="px-1 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                  Todas as opções
                </p>
                <div className="space-y-2.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onPointerEnter={() => {
                          if (item.prefetch) prefetchRoute(item.prefetch);
                        }}
                        onTouchStart={() => {
                          if (item.prefetch) prefetchRoute(item.prefetch);
                        }}
                        onClick={() => onSelect(area, item)}
                        className="w-full min-h-[72px] flex items-center gap-4 px-4 py-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 active:scale-[0.99] transition-all text-left cursor-pointer"
                      >
                        <Icon className={`w-6 h-6 ${item.colorClass} shrink-0`} strokeWidth={1.9} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-body text-[15px] font-semibold text-white leading-tight truncate">
                              {item.label}
                            </p>
                            {item.badge && (
                              <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <p className="font-body text-[13px] text-white/55 line-clamp-1 mt-1">
                            {item.desc}
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-white/35 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Seção Sobre */}
              <div>
                <p className="px-1 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                  Sobre
                </p>
                <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] px-4 py-3.5">
                  <p className="font-body text-xs text-white/55 leading-relaxed">{tip}</p>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;

  const [aulasOpen, setAulasOpen] = useState(false);
  const [praticarOpen, setPraticarOpen] = useState(false);
  const [resumosOpen, setResumosOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [externalMenuOpen, setExternalMenuOpen] = useState(false);
  const [explicitHidden, setExplicitHidden] = useState(false);

  const prefetchProfile = usePrefetchProfileSummary();

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setExternalMenuOpen(!!detail?.open);
    };
    window.addEventListener('sidemenu-state', handler);
    startAppMetrics();
    const idle: any = (window as any).requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 300));
    idle(() => {
      prefetchProfile();
      import('@/components/vademecum/navigation/SideMenu').catch(() => {});
    });
    return () => window.removeEventListener('sidemenu-state', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleOpenChat = () => setChatOpen(true);
    window.addEventListener('direitoprime:abrir-chat', handleOpenChat);
    return () => window.removeEventListener('direitoprime:abrir-chat', handleOpenChat);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { hidden?: boolean } | undefined;
      if (detail && typeof detail.hidden === 'boolean') {
        setExplicitHidden(detail.hidden);
      }
    };
    window.addEventListener('direitoprime:bottom-nav-visibility', handler as EventListener);
    return () => window.removeEventListener('direitoprime:bottom-nav-visibility', handler as EventListener);
  }, []);

  useEffect(() => {
    setExternalMenuOpen(false);
    setSideMenuOpen(false);
    setExplicitHidden(false);
    setAulasOpen(false);
    setPraticarOpen(false);
    setResumosOpen(false);
    setAudioOpen(false);
  }, [path]);

  useEffect(() => {
    prefetchMainTabsIdle();
  }, []);

  const handleNavWarmup = () => {
    try {
      prefetchRoute('biblioteca');
      prefetchRoute('aulas');
    } catch {
      /* noop */
    }
  };

  const keyboardHeight = useKeyboardHeight();
  const hideNav =
    sideMenuOpen ||
    externalMenuOpen ||
    explicitHidden ||
    keyboardHeight > 0 ||
    path.startsWith('/blog') ||
    path.startsWith('/noticias/boletins');

  // Visível na Home e nas seções principais de Biblioteca
  if (path !== '/' && path !== '/biblioteca' && !path.startsWith('/bibliotecas')) {
    return null;
  }

  const isPraticarActive =
    praticarOpen ||
    path.startsWith('/questoes') ||
    path.startsWith('/flashcards') ||
    path.startsWith('/simulados') ||
    path.startsWith('/lei-seca') ||
    path.startsWith('/licoes');

  const isAudioActive =
    audioOpen ||
    path.startsWith('/audioaulas') ||
    path.startsWith('/pilulas') ||
    path.startsWith('/audiobooks');

  const isResumosActive =
    resumosOpen ||
    path.startsWith('/resumos-juridicos') ||
    path.startsWith('/mapas-mentais');
  const isAulasActive =
    aulasOpen ||
    path.startsWith('/aulas') ||
    path.startsWith('/videoaulas');
  const isInicioActive =
    path === '/' &&
    !praticarOpen &&
    !resumosOpen &&
    !aulasOpen &&
    !audioOpen;

  const navigateFromSheet = (_area: SheetAreaKey, item: SheetNavItem) => {
    haptic.selection();
    setAulasOpen(false);
    setPraticarOpen(false);
    setResumosOpen(false);
    setAudioOpen(false);
    startTransition(() => navigate(item.to));
  };

  const navItems = [
    {
      id: 'inicio',
      label: 'Início',
      ariaLabel: 'Início',
      icon: Home,
      active: isInicioActive,
      onClick: () => {
        haptic.selection();
        setAulasOpen(false);
        setPraticarOpen(false);
        setResumosOpen(false);
        setAudioOpen(false);
        if (path !== '/') startTransition(() => navigate('/'));
      },
    },
    {
      id: 'aulas',
      label: 'Aulas',
      ariaLabel: 'Aulas de Direito',
      icon: GraduationCap,
      active: isAulasActive,
      prefetch: 'aulas' as PrefetchKey,
      onClick: () => {
        haptic.selection();
        setPraticarOpen(false);
        setResumosOpen(false);
        setAudioOpen(false);
        setAulasOpen((prev) => !prev);
      },
    },
    {
      id: 'praticar',
      label: 'Praticar',
      ariaLabel: 'Praticar',
      icon: Target,
      active: isPraticarActive,
      onClick: () => {
        haptic.selection();
        setAulasOpen(false);
        setResumosOpen(false);
        setAudioOpen(false);
        setPraticarOpen((prev) => !prev);
      },
    },
    {
      id: 'resumos',
      label: 'Resumos',
      ariaLabel: 'Resumos e Mapas Mentais',
      icon: NotebookPen,
      active: isResumosActive,
      onClick: () => {
        haptic.selection();
        setAulasOpen(false);
        setPraticarOpen(false);
        setAudioOpen(false);
        setResumosOpen((prev) => !prev);
      },
    },
    {
      id: 'audio',
      label: 'Áudio',
      ariaLabel: 'Áudio Aulas e Pílulas',
      icon: Headphones,
      active: isAudioActive,
      onClick: () => {
        haptic.selection();
        setAulasOpen(false);
        setPraticarOpen(false);
        setResumosOpen(false);
        setAudioOpen((prev) => !prev);
      },
    },
  ];

  const navContent = (
    <>
      <nav
        aria-label="Navegação principal"
        role="navigation"
        data-bottom-nav
        className={`fixed z-50 transition-all duration-200 ease-out
          bottom-[calc(0.75rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))] left-2.5 right-2.5 sm:left-5 sm:right-5 mx-auto w-auto max-w-xl sm:max-w-2xl
          bg-[#141418]/94 backdrop-blur-xl border border-white/15 rounded-[28px] sm:rounded-[30px] shadow-[0_14px_36px_rgba(0,0,0,0.72)]
          md:top-0 md:bottom-0 md:left-0 md:right-auto md:mx-0 md:max-w-none md:w-[100px] md:border-t-0 md:rounded-none md:bg-black/95 md:shadow-none md:border-r md:border-white/10
          ${hideNav ? 'translate-y-[160%] md:-translate-x-[140%] md:translate-y-0 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'}`}
      >
        <div
          onPointerDown={handleNavWarmup}
          onTouchStart={handleNavWarmup}
          className="relative z-10 md:h-full"
        >
          <div className="px-2 py-2.5 sm:px-3.5 sm:py-3 md:px-2 md:py-8 md:h-full md:flex md:flex-col md:justify-center">
            <div className="grid grid-cols-5 items-center gap-1 sm:gap-2.5 md:grid-cols-1 md:items-stretch md:gap-5">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onPointerDown={item.prefetch ? () => prefetchRoute(item.prefetch!) : undefined}
                    onMouseEnter={item.prefetch ? () => prefetchRoute(item.prefetch!) : undefined}
                    onClick={item.onClick}
                    data-track="bottom_nav_click"
                    data-track-destino={item.id}
                    className={`min-h-[64px] sm:min-h-[70px] md:min-h-[74px] flex flex-col items-center justify-center gap-1.5 py-2.5 px-0.5 sm:px-2 md:py-4 rounded-2xl transition-all active:scale-95 touch-manipulation cursor-pointer ${
                      item.active
                        ? 'bg-primary text-primary-foreground shadow-md shadow-primary/30 font-semibold'
                        : 'text-white/65 hover:text-white hover:bg-white/5'
                    }`}
                    aria-label={item.ariaLabel}
                  >
                    <Icon
                      className={`w-7 h-7 sm:w-[30px] sm:h-[30px] shrink-0 ${
                        item.active
                          ? 'drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]'
                          : 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]'
                      }`}
                      strokeWidth={item.active ? 2.1 : 1.75}
                    />
                    <span className="font-body text-[10px] xs:text-[10.5px] sm:text-[12px] md:text-[11px] leading-tight text-center whitespace-nowrap">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </nav>

      <BottomNavAreaSheet
        open={aulasOpen}
        area="aulas"
        title="Aulas"
        subtitle="Escolha como estudar agora"
        tip="As Aulas Interativas combinam explicação passo a passo e fixação prática; as Videoaulas oferecem aulas completas por disciplina."
        items={AULAS_ITENS}
        onClose={() => setAulasOpen(false)}
        onSelect={navigateFromSheet}
      />

      <BottomNavAreaSheet
        open={praticarOpen}
        area="praticar"
        title="Praticar"
        subtitle="Escolha como treinar agora"
        tip="Reúne Questões comentadas, Flashcards de memorização espaçada, Simulados completos e Lições artigo por artigo."
        items={PRATICAR_ITENS}
        onClose={() => setPraticarOpen(false)}
        onSelect={navigateFromSheet}
      />

      <BottomNavAreaSheet
        open={resumosOpen}
        area="resumos"
        title="Resumos"
        subtitle="Revise com sínteses e esquemas visuais"
        tip="Inclui Resumos Conceituais, Método Cornell, Método Feynman e Mapas Mentais para revisão rápida antes das provas."
        items={RESUMOS_ITENS}
        onClose={() => setResumosOpen(false)}
        onSelect={navigateFromSheet}
      />

      <BottomNavAreaSheet
        open={audioOpen}
        area="audio"
        title="Áudio"
        subtitle="Estude ouvindo onde estiver"
        tip="Reúne Áudio Aulas completas por disciplina e Pílulas em áudio para revisão rápida no dia a dia."
        items={AUDIO_ITENS}
        onClose={() => setAudioOpen(false)}
        onSelect={navigateFromSheet}
      />

      {sideMenuOpen && (
        <Suspense fallback={null}>
          <SideMenu open={sideMenuOpen} onClose={() => setSideMenuOpen(false)} />
        </Suspense>
      )}

      {searchOpen && (
        <Suspense fallback={null}>
          <SearchOverlay
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            onSelectLei={(lei) => {
              setSearchOpen(false);
              pushRecente({
                tipo: lei.tipo,
                leiId: lei.leiId,
                nome: lei.nome,
                descricao: lei.descricao,
                tabela_nome: lei.tabela_nome,
              });
              const slug = leiToSlug({ id: lei.leiId, nome: lei.nome });
              const base = `/legislacao/${tipoToSlug(lei.tipo)}/${slug}`;
              navigate(lei.artigoNumero ? `${base}/${encodeURIComponent(lei.artigoNumero)}` : base);
            }}
          />
        </Suspense>
      )}

      {chatOpen && (
        <Suspense fallback={null}>
          <AssistenteOverlay open={chatOpen} onClose={() => setChatOpen(false)} />
        </Suspense>
      )}
    </>
  );

  return typeof document !== 'undefined' ? createPortal(navContent, document.body) : navContent;
};

export default BottomNav;
