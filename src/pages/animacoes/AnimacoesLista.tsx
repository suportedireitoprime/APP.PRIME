import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clapperboard,
  Heart,
  Play,
  Search,
  Star,
  X,
} from 'lucide-react';
import animacoesHomeRaw from '@/data/animacoesHomeCatalog.json';
import type { AnimacaoHomeItem, AnimacaoTipo } from '@/data/animacoesTypes';
import {
  formatAnimacaoTitulo,
  formatAreaCurta,
  isAnimacaoInterativa,
} from '@/data/animacoesTypes';
import { useIsDesktop } from '@/hooks/use-desktop';
import { useAnimacoesInteracoes } from '@/hooks/useAnimacoesInteracoes';
import { useSubscription } from '@/hooks/useSubscription';
import { FreemiumUpgradeSheet, PremiumCrownBadge } from '@/components/subscription/FreemiumUpgradeSheet';
import { haptic } from '@/lib/nativeHaptics';
import { resetGlobalScroll } from '@/lib/scrollUtils';
import ShapeGrid from '@/components/ui/ShapeGrid';

const animacoesCatalog = animacoesHomeRaw as AnimacaoHomeItem[];

type FiltroStatus = 'Todas' | 'Não vistas' | 'Favoritas';

const AnimacoesLista: React.FC = () => {
  const navigate = useNavigate();
  const { tipo } = useParams<{ tipo?: string }>();
  const isDesktop = useIsDesktop();

  const tipoAtual: AnimacaoTipo = tipo === 'interativas' ? 'interativas' : 'conceituais';
  const { isPremium } = useSubscription();
  const [showUpgradeSheet, setShowUpgradeSheet] = useState(false);

  const [busca, setBusca] = useState('');
  const [statusFiltro, setStatusFiltro] = useState<FiltroStatus>('Todas');
  const [areaFiltro, setAreaFiltro] = useState<string>('Todas');

  const baseTipo = useMemo(
    () =>
      animacoesCatalog.filter((item) =>
        tipoAtual === 'interativas' ? isAnimacaoInterativa(item) : !isAnimacaoInterativa(item)
      ),
    [tipoAtual]
  );

  const freeSlugs = useMemo(
    () => new Set(baseTipo.slice(0, 2).map((i) => i.slug)),
    [baseTipo]
  );

  const { statsMap, toggleFavorito } = useAnimacoesInteracoes(baseTipo);

  const areasDisponiveis = useMemo(() => {
    const unicas = Array.from(new Set(baseTipo.map((a) => a.categoria))).sort();
    return ['Todas', ...unicas];
  }, [baseTipo]);

  useEffect(() => {
    setStatusFiltro('Todas');
    setAreaFiltro('Todas');
  }, [tipoAtual]);

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return baseTipo.filter((item) => {
      const st = statsMap[item.slug];
      if (statusFiltro === 'Não vistas' && st?.visto) return false;
      if (statusFiltro === 'Favoritas' && !st?.favoritada) return false;
      if (areaFiltro !== 'Todas' && item.categoria !== areaFiltro) return false;
      if (!q) return true;
      return (
        item.titulo.toLowerCase().includes(q) ||
        (item.tituloHtml || '').toLowerCase().includes(q) ||
        (item.artigoRef || '').toLowerCase().includes(q) ||
        (item.exameRef || '').toLowerCase().includes(q) ||
        item.categoria.toLowerCase().includes(q)
      );
    });
  }, [baseTipo, busca, statusFiltro, areaFiltro, statsMap]);

  return (
    <div
      className={`w-full bg-[#09090B] text-foreground relative overflow-x-hidden ${
        isDesktop
          ? 'min-h-full pb-10'
          : 'min-h-screen pb-[calc(6rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))]'
      }`}
    >
      {!isDesktop && (
        <div className="fixed inset-0 z-0 pointer-events-none opacity-60">
          <ShapeGrid />
        </div>
      )}

      <main className="relative z-10 max-w-[1440px] mx-auto pt-[calc(0.75rem+var(--sai-top,env(safe-area-inset-top,0px)))] px-4 sm:px-6 space-y-5">
        {/* Header Minimalista */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                resetGlobalScroll();
                navigate('/animacoes');
              }}
              aria-label="Voltar para Animações"
              className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white shrink-0 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.4} />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-bold text-white tracking-tight truncate">
                {tipoAtual === 'interativas' ? 'Interativas · Questões OAB' : 'Conceituais'}
              </h1>
              <p className="text-xs text-zinc-400 truncate">
                {filtradas.length} de {baseTipo.length} animações
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(['interativas', 'conceituais'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  haptic.selection();
                  navigate(`/animacoes/lista/${t}`, { replace: true });
                }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  tipoAtual === t
                    ? 'bg-white text-zinc-950 border-white'
                    : 'bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10'
                }`}
              >
                {t === 'interativas' ? 'Interativas' : 'Conceituais'}
              </button>
            ))}
          </div>
        </header>

        {/* Busca + Filtros enxutos */}
        <div className="space-y-2.5">
          <div className="relative max-w-2xl">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por caso, área ou exame..."
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#141416] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30 transition-colors"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar -mx-4 sm:mx-0 px-4 sm:px-0">
            {(['Todas', 'Não vistas', 'Favoritas'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  haptic.selection();
                  setStatusFiltro(st);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  statusFiltro === st
                    ? 'bg-white text-zinc-950 border-white'
                    : 'bg-[#141416] hover:bg-[#1A1A1E] text-zinc-300 border-white/10'
                }`}
              >
                {st}
              </button>
            ))}

            <span className="w-px h-4 bg-white/10 shrink-0 mx-0.5" aria-hidden="true" />

            {areasDisponiveis.map((area) => (
              <button
                key={area}
                type="button"
                onClick={() => {
                  haptic.selection();
                  setAreaFiltro(area);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  areaFiltro === area
                    ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                    : 'bg-[#141416] hover:bg-[#1A1A1E] text-zinc-400 border-white/10'
                }`}
              >
                {area === 'Todas' ? 'Todas as áreas' : formatAreaCurta(area)}
              </button>
            ))}
          </div>
        </div>

        {/* Lista Minimalista */}
        {filtradas.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#141416] border border-white/10 text-center text-sm text-zinc-400">
            Nenhuma animação encontrada para esse filtro.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {filtradas.map((item, idx) => {
              const st = statsMap[item.slug];
              const title = formatAnimacaoTitulo(item.tituloHtml || item.titulo);
              const isLocked = !isPremium && !freeSlugs.has(item.slug);
              const handleOpen = () => {
                if (isLocked) {
                  haptic.impact('medium');
                  setShowUpgradeSheet(true);
                  return;
                }
                haptic.selection();
                navigate(`/animacoes/${item.slug}`);
              };
              return (
                <div
                  key={item.slug}
                  onClick={handleOpen}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpen();
                    }
                  }}
                  className="group cursor-pointer flex items-center gap-3.5 p-3 rounded-2xl bg-[#141416] hover:bg-[#1A1A1E] border border-white/10 hover:border-white/20 text-left transition-colors relative"
                >
                  <div className="relative shrink-0">
                    {item.capaThumbR2Url || item.capaR2Url ? (
                      <img
                        src={item.capaThumbR2Url || item.capaR2Url || ''}
                        alt={title}
                        width={72}
                        height={102}
                        loading={idx < 8 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="w-[68px] sm:w-[76px] aspect-[7/10] rounded-xl object-cover shrink-0 border border-white/10 group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-[68px] sm:w-[76px] aspect-[7/10] rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center shrink-0">
                        <Clapperboard className="w-5 h-5 text-zinc-500" />
                      </div>
                    )}
                    {isLocked && (
                      <PremiumCrownBadge className="absolute top-1.5 right-1.5 z-10" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <h2 className="text-sm sm:text-base font-semibold text-white leading-snug line-clamp-2 group-hover:text-sky-300 transition-colors">
                      {title}
                    </h2>
                    <div className="flex items-center gap-2 text-xs text-zinc-400 flex-wrap">
                      <span className="truncate">{formatAreaCurta(item.categoria)}</span>
                      {item.exameRef && (
                        <>
                          <span className="text-zinc-600">·</span>
                          <span className="text-zinc-400">{item.exameRef}</span>
                        </>
                      )}
                      {st?.media ? (
                        <>
                          <span className="text-zinc-600">·</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-400 font-medium">
                            <Star className="w-3 h-3 fill-amber-400" />
                            {st.media.toFixed(1)}
                          </span>
                        </>
                      ) : null}
                      {st?.visto && (
                        <>
                          <span className="text-zinc-600">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Visto
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleFavorito(item.slug);
                      }}
                      aria-label={st?.favoritada ? 'Remover dos favoritos' : 'Favoritar'}
                      className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
                        st?.favoritada
                          ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                          : 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${st?.favoritada ? 'fill-rose-400 text-rose-400' : ''}`} />
                    </button>
                    <div className="w-9 h-9 rounded-full bg-white text-zinc-950 flex items-center justify-center shadow group-hover:scale-105 transition-transform">
                      <Play className="w-4 h-4 ml-0.5 fill-current" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <FreemiumUpgradeSheet
        open={showUpgradeSheet}
        onClose={() => setShowUpgradeSheet(false)}
        title="Animações Exclusivas Prime"
        description="No plano gratuito você tem acesso a 2 animações interativas e 2 conceituais. Assine o Direito Prime para liberar todas."
        limitHint="2 interativas e 2 conceituais liberadas no plano gratuito"
      />
    </div>
  );
};

export default AnimacoesLista;
