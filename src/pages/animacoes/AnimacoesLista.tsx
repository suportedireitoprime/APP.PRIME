import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clapperboard,
  Heart,
  MessageSquare,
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
  getAreaBadgeStyle,
  isAnimacaoInterativa,
} from '@/data/animacoesTypes';
import { useIsDesktop } from '@/hooks/use-desktop';
import { useAnimacoesInteracoes } from '@/hooks/useAnimacoesInteracoes';
import { haptic } from '@/lib/nativeHaptics';
import { resetGlobalScroll } from '@/lib/scrollUtils';

const animacoesCatalog = animacoesHomeRaw as AnimacaoHomeItem[];

type OrdenacaoLista = 'padrao' | 'ranking' | 'comentarios';

const AnimacoesLista: React.FC = () => {
  const navigate = useNavigate();
  const { tipo } = useParams<{ tipo?: string }>();
  const isDesktop = useIsDesktop();

  const tipoAtual: AnimacaoTipo = tipo === 'interativas' ? 'interativas' : 'conceituais';

  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState<string>('Todas');
  const [tema, setTema] = useState<string>('Todos');
  const [ordenacao, setOrdenacao] = useState<OrdenacaoLista>('padrao');

  const baseTipo = useMemo(
    () =>
      animacoesCatalog.filter((item) =>
        tipoAtual === 'interativas' ? isAnimacaoInterativa(item) : !isAnimacaoInterativa(item)
      ),
    [tipoAtual]
  );

  const { statsMap, toggleFavorito } = useAnimacoesInteracoes(baseTipo);

  const categorias = useMemo(() => {
    const unicas = Array.from(new Set(baseTipo.map((a) => a.categoria))).sort();
    return ['Todas', 'Não vistas', 'Favoritas', ...unicas];
  }, [baseTipo]);

  const temasDisponiveis = useMemo(() => {
    const filtradosCat = baseTipo.filter((item) => {
      if (categoria === 'Não vistas') return !statsMap[item.slug]?.visto;
      if (categoria === 'Favoritas') return Boolean(statsMap[item.slug]?.favoritada);
      if (categoria !== 'Todas') return item.categoria === categoria;
      return true;
    });
    const setTemas = new Set<string>();
    for (const item of filtradosCat) {
      if (item.artigoRef?.trim()) setTemas.add(item.artigoRef.trim());
    }
    return ['Todos', ...Array.from(setTemas).sort()];
  }, [baseTipo, categoria, statsMap]);

  useEffect(() => {
    setCategoria('Todas');
    setTema('Todos');
  }, [tipoAtual]);

  useEffect(() => {
    setTema('Todos');
  }, [categoria]);

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const lista = baseTipo.filter((item) => {
      const st = statsMap[item.slug];
      if (categoria === 'Não vistas') {
        if (st?.visto) return false;
      } else if (categoria === 'Favoritas') {
        if (!st?.favoritada) return false;
      } else if (categoria !== 'Todas' && item.categoria !== categoria) {
        return false;
      }
      if (tema !== 'Todos' && (item.artigoRef?.trim() || '') !== tema) return false;
      if (!q) return true;
      return (
        item.titulo.toLowerCase().includes(q) ||
        (item.tituloHtml || '').toLowerCase().includes(q) ||
        (item.artigoRef || '').toLowerCase().includes(q) ||
        (item.exameRef || '').toLowerCase().includes(q) ||
        item.categoria.toLowerCase().includes(q)
      );
    });

    if (ordenacao === 'ranking') {
      return [...lista].sort((a, b) => {
        const sa = statsMap[a.slug];
        const sb = statsMap[b.slug];
        if ((sb?.media || 0) !== (sa?.media || 0)) return (sb?.media || 0) - (sa?.media || 0);
        return (sb?.totalVotos || 0) - (sa?.totalVotos || 0);
      });
    }
    if (ordenacao === 'comentarios') {
      return [...lista].sort(
        (a, b) => (statsMap[b.slug]?.totalComentarios || 0) - (statsMap[a.slug]?.totalComentarios || 0)
      );
    }
    return lista;
  }, [baseTipo, busca, categoria, tema, ordenacao, statsMap]);

  return (
    <div
      className={`w-full bg-[#09090B] text-foreground relative overflow-x-hidden ${
        isDesktop
          ? 'min-h-full pb-10'
          : 'min-h-screen pb-[calc(6rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))]'
      }`}
    >
      <main className="relative z-10 max-w-[1440px] mx-auto pt-[calc(0.75rem+var(--sai-top,env(safe-area-inset-top,0px)))] px-4 sm:px-6 space-y-5">
        {/* Header */}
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
                {tipoAtual === 'interativas'
                  ? 'Animações Interativas (Questões OAB)'
                  : 'Animações Conceituais'}
              </h1>
              <p className="text-xs text-zinc-400 truncate">
                {filtradas.length} de {baseTipo.length} casos •{' '}
                {tipoAtual === 'interativas'
                  ? 'Com questão da OAB ao final'
                  : 'Casos explicativos e doutrina'}
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            {(['conceituais', 'interativas'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  haptic.selection();
                  navigate(`/animacoes/lista/${t}`, { replace: true });
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  tipoAtual === t
                    ? 'bg-red-600 text-white border-red-500'
                    : 'bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10'
                }`}
              >
                {t === 'conceituais' ? 'Conceituais' : 'Interativas'}
              </button>
            ))}
          </div>
        </header>

        {/* Busca + Ordenação + Filtros */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por caso, área ou prova (ex: OAB, Penal, Civil)..."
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

            <div className="flex items-center gap-2 shrink-0 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'padrao', label: 'Padrão' },
                  { id: 'ranking', label: 'Melhor Avaliadas' },
                  { id: 'comentarios', label: 'Mais Comentadas' },
                ] as const
              ).map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setOrdenacao(ord.id);
                  }}
                  className={`h-11 px-3 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                    ordenacao === ord.id
                      ? 'bg-white/15 border-red-500/50 text-red-400'
                      : 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-400'
                  }`}
                >
                  {ord.label}
                </button>
              ))}
            </div>
          </div>

          {/* Áreas do Direito */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar -mx-4 sm:-mx-6 px-4 sm:px-6">
            {categorias.map((cat) => {
              const ativo = categoria === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setCategoria(cat);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                    ativo
                      ? 'bg-red-600 text-white border-red-500 shadow-md shadow-red-600/20'
                      : 'bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Temas */}
          {temasDisponiveis.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar -mx-4 sm:-mx-6 px-4 sm:px-6">
              {temasDisponiveis.map((t) => {
                const ativo = tema === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      haptic.selection();
                      setTema(t);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                      ativo
                        ? 'bg-red-600/20 text-red-400 border-red-500/60'
                        : 'bg-white/[0.03] hover:bg-white/[0.08] text-zinc-400 border-white/10'
                    }`}
                  >
                    {t === 'Todos' ? 'Todos os temas' : t}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Lista Vertical */}
        {filtradas.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white/[0.03] border border-white/10 text-center text-sm text-zinc-400">
            Nenhuma animação encontrada para esse filtro.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {filtradas.map((item, idx) => {
              const st = statsMap[item.slug];
              return (
                <div
                  key={item.slug}
                  onClick={() => {
                    haptic.selection();
                    navigate(`/animacoes/${item.slug}`);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/animacoes/${item.slug}`);
                    }
                  }}
                  className="group cursor-pointer flex items-center gap-3.5 p-3 rounded-2xl bg-zinc-900/90 hover:bg-zinc-800/90 border border-zinc-800 hover:border-zinc-700 text-left transition-colors"
                >
                  {item.capaThumbR2Url || item.capaR2Url ? (
                    <div className="relative w-[76px] sm:w-[88px] aspect-[7/10] rounded-xl bg-zinc-900 overflow-hidden shrink-0 border border-white/15">
                      <img
                        src={item.capaThumbR2Url || item.capaR2Url || ''}
                        alt={formatAnimacaoTitulo(item.tituloHtml || item.titulo)}
                        width={88}
                        height={126}
                        loading={idx < 8 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  ) : (
                    <div className="w-[76px] sm:w-[88px] aspect-[7/10] rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center shrink-0">
                      <Clapperboard className="w-6 h-6 text-red-500" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        style={getAreaBadgeStyle(item.categoria)}
                        className="px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider"
                      >
                        {formatAreaCurta(item.categoria)}
                      </span>
                      {st?.visto ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          <span>Visto</span>
                        </span>
                      ) : (
                        <span
                          style={{ backgroundColor: '#10B981', color: '#09090B' }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider"
                        >
                          NOVO
                        </span>
                      )}
                      {item.artigoRef && (
                        <span className="text-[11px] text-zinc-400 truncate">
                          {item.artigoRef}
                        </span>
                      )}
                    </div>

                    <h2 className="text-sm sm:text-base font-bold text-white leading-snug line-clamp-2 group-hover:text-amber-300 transition-colors">
                      {formatAnimacaoTitulo(item.tituloHtml || item.titulo)}
                    </h2>

                    <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                      <span className="flex items-center gap-1 text-amber-400 font-semibold">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{st?.media ? st.media.toFixed(1) : '0.0'}</span>
                        <span className="text-zinc-500 font-normal">({st?.totalVotos || 0})</span>
                      </span>
                      <span className="flex items-center gap-1 text-sky-400 font-medium">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{st?.totalComentarios || 0}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleFavorito(item.slug);
                      }}
                      aria-label={st?.favoritada ? 'Remover dos favoritos' : 'Favoritar'}
                      className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
                        st?.favoritada
                          ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                          : 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-300'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${st?.favoritada ? 'fill-rose-400 text-rose-400' : ''}`} />
                    </button>
                    <div className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-transform shrink-0">
                      <Play className="w-4 h-4 ml-0.5 fill-current" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default AnimacoesLista;
