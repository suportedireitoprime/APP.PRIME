import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Search, Star, X } from 'lucide-react';
import animacoesHomeRaw from '@/data/animacoesHomeCatalog.json';
import type { AnimacaoHomeItem } from '@/data/animacoesTypes';
import { formatAnimacaoTitulo, isAnimacaoInterativa } from '@/data/animacoesTypes';
import { useIsDesktop } from '@/hooks/use-desktop';
import { useAnimacoesInteracoes } from '@/hooks/useAnimacoesInteracoes';
import { useSubscription } from '@/hooks/useSubscription';
import { FreemiumUpgradeSheet } from '@/components/subscription/FreemiumUpgradeSheet';
import { getFreeAnimacaoSlugs } from '@/lib/freemiumRules';
import { haptic } from '@/lib/nativeHaptics';
import { resetGlobalScroll } from '@/lib/scrollUtils';
import { AnimacoesCarrossel } from '@/components/animacoes/AnimacoesCarrossel';
import { AnimacoesRanking } from '@/components/animacoes/AnimacoesRanking';
import { AnimacoesPlayer } from '@/components/animacoes/AnimacoesPlayer';
import { AnimacoesHero } from '@/components/animacoes/AnimacoesHero';
import ShapeGrid from '@/components/ui/ShapeGrid';

const animacoesCatalog = animacoesHomeRaw as AnimacaoHomeItem[];

const Animacoes: React.FC = () => {
  const navigate = useNavigate();
  const { slug } = useParams<{ slug?: string }>();
  const isDesktop = useIsDesktop();
  const { isPremium } = useSubscription();

  const [busca, setBusca] = useState('');
  const [gabaritoAtivo, setGabaritoAtivo] = useState<string | null>(null);

  const freeSlugs = useMemo(
    () => getFreeAnimacaoSlugs(animacoesCatalog, (i) => isAnimacaoInterativa(i)),
    []
  );

  const ativa = useMemo(
    () => (slug ? animacoesCatalog.find((a) => a.slug === slug) || null : null),
    [slug]
  );
  const ativaBloqueada = !!ativa && !isPremium && !freeSlugs.has(ativa.slug);

  useEffect(() => {
    setGabaritoAtivo(null);
    if (!ativa?.htmlR2Url || !isAnimacaoInterativa(ativa)) return;
    let active = true;
    const questaoUrl = ativa.htmlR2Url.replace(/\/index\.html$/, '/questao.json');
    fetch(questaoUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then((q) => {
        if (active && q?.gabarito) setGabaritoAtivo(String(q.gabarito));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [ativa]);

  const proximaDaArea = useMemo(() => {
    if (!ativa) return null;
    const daArea = animacoesCatalog.filter((a) => a.categoria === ativa.categoria);
    if (daArea.length <= 1) return null;
    const idx = daArea.findIndex((a) => a.slug === ativa.slug);
    return daArea[(idx + 1) % daArea.length] || null;
  }, [ativa]);

  const {
    userId,
    statsMap,
    ranking,
    comentarios,
    loadingComentarios,
    enviandoComentario,
    avaliar,
    toggleFavorito,
    enviarComentario,
    excluirComentario,
    marcarComoVista,
  } = useAnimacoesInteracoes(animacoesCatalog, ativa?.slug);

  useEffect(() => {
    if (ativa?.slug) {
      void marcarComoVista(ativa.slug);
    }
  }, [ativa?.slug, marcarComoVista]);

  const catalogBySlug = useMemo(() => {
    const map: Record<string, AnimacaoHomeItem> = {};
    for (const item of animacoesCatalog) map[item.slug] = item;
    return map;
  }, []);

  const filtradosBusca = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return animacoesCatalog;
    return animacoesCatalog.filter(
      (item) =>
        item.titulo.toLowerCase().includes(q) ||
        (item.tituloHtml || '').toLowerCase().includes(q) ||
        (item.artigoRef || '').toLowerCase().includes(q) ||
        (item.exameRef || '').toLowerCase().includes(q) ||
        item.categoria.toLowerCase().includes(q)
    );
  }, [busca]);

  const conceituais = useMemo(
    () => filtradosBusca.filter((item) => !isAnimacaoInterativa(item)),
    [filtradosBusca]
  );

  const interativas = useMemo(
    () => filtradosBusca.filter((item) => isAnimacaoInterativa(item)),
    [filtradosBusca]
  );

  const activeStats = ativa ? statsMap[ativa.slug] : undefined;
  const totalVistas = useMemo(
    () => animacoesCatalog.filter((item) => statsMap[item.slug]?.visto).length,
    [statsMap]
  );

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

      {!ativa && (
        <div className="relative z-10 max-w-[1600px] mx-auto">
          <AnimacoesHero
            total={animacoesCatalog.length}
            vistas={totalVistas}
            interativasCount={interativas.length}
            conceituaisCount={conceituais.length}
          />
        </div>
      )}

      <main
        className={`relative z-10 max-w-[1600px] mx-auto ${
          ativa
            ? 'pt-[calc(0.75rem+var(--sai-top,env(safe-area-inset-top,0px)))] px-0 sm:px-6 space-y-3 sm:space-y-4'
            : 'pt-5 px-4 sm:px-6 space-y-6'
        }`}
      >
        {/* Header apenas quando está no Player */}
        {ativa && (
          <header className="flex items-center justify-between gap-3 px-3 sm:px-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  haptic.selection();
                  navigate('/animacoes');
                }}
                aria-label="Voltar para Animações"
                className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white shrink-0 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.4} />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-2xl font-bold text-white tracking-tight truncate">
                  {formatAnimacaoTitulo(ativa.tituloHtml || ativa.titulo)}
                </h1>
                <p className="text-xs text-zinc-400 truncate">
                  {ativa.categoria}
                  {ativa.artigoRef ? ` • ${ativa.artigoRef}` : ''}
                  {gabaritoAtivo ? ` • Gabarito ${gabaritoAtivo}` : ''}
                </p>
              </div>
            </div>

            {activeStats && (
              <div className="hidden sm:flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {activeStats.media > 0 ? activeStats.media.toFixed(1) : 'Novo'}
                  <span className="text-zinc-400 font-normal">({activeStats.totalVotos})</span>
                </span>
              </div>
            )}
          </header>
        )}

        {ativa ? (
          ativaBloqueada ? (
            <FreemiumUpgradeSheet
              open={true}
              onClose={() => navigate('/animacoes', { replace: true })}
              title="Animações Exclusivas Prime"
              description="No plano gratuito você tem acesso a 2 animações interativas e 2 conceituais. Assine o Direito Prime para liberar todas."
              limitHint="2 interativas e 2 conceituais liberadas no plano gratuito"
            />
          ) : (
            <AnimacoesPlayer
            ativa={ativa}
            proximaDaArea={proximaDaArea}
            activeStats={activeStats}
            comentarios={comentarios}
            loadingComentarios={loadingComentarios}
            enviandoComentario={enviandoComentario}
            userId={userId}
            onAvaliar={avaliar}
            onToggleFavorito={toggleFavorito}
            onEnviarComentario={enviarComentario}
            onExcluirComentario={excluirComentario}
          />
          )
        ) : (
          <div className="space-y-7">
            {/* Busca Rápida */}
            <div className="relative max-w-2xl">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar animação por caso, área ou prova (ex: OAB, Penal, Civil)..."
                className="w-full h-11 pl-10 pr-10 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-600/60 transition-colors"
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

            {/* Top 3 Ranking */}
            {!busca && <AnimacoesRanking ranking={ranking} catalogBySlug={catalogBySlug} />}

            {/* Carrossel 1: Interativas (com questões OAB no final) */}
            <AnimacoesCarrossel
              tipo="interativas"
              titulo="Interativas · Questões no Final"
              subtitulo="Histórias animadas com questão da OAB para resolver ao final"
              items={interativas}
              statsMap={statsMap}
              onToggleFavorito={toggleFavorito}
              freeSlugs={freeSlugs}
            />

            {/* Carrossel 2: Conceituais */}
            <AnimacoesCarrossel
              tipo="conceituais"
              titulo="Conceituais"
              subtitulo="Explicações visuais de conceitos e casos clássicos"
              items={conceituais}
              statsMap={statsMap}
              onToggleFavorito={toggleFavorito}
              freeSlugs={freeSlugs}
            />

            {conceituais.length === 0 && interativas.length === 0 && (
              <div className="p-8 rounded-2xl bg-white/[0.03] border border-white/10 text-center text-sm text-zinc-400">
                Nenhuma animação encontrada para essa busca.
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default Animacoes;
