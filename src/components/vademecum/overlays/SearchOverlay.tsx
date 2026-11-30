// @ts-nocheck
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';

import { 
  ArrowLeft, Search, Scale, BookOpen, Clock, Gavel, Mic, MicOff, X, Loader2, Heart,
  Play, PenLine, FileText, Newspaper, Film, BookMarked, Stamp, ListChecks, ChevronDown
} from 'lucide-react';
import { PrimeBottomSheet } from './PrimeBottomSheet';
import { useNavigate } from 'react-router-dom';
import { Input } from '@/components/ui/input';

import { useFuzzySearch } from '@/hooks/useFuzzySearch';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { track } from '@/lib/analyticsEvents';

import { LEIS_CATALOG } from '@/data/leisCatalog';
import { getRecentes, getPopularLeiIds, bumpLeiSearch } from '@/lib/leisRecentes';
import { isFavorito, toggleFavorito, LEIS_FAVORITOS_EVENT } from '@/lib/leisFavoritos';
import { useBuscaConteudo, type ConteudoTipo } from '@/hooks/useBuscaConteudo';
import ConteudoBusca from '@/components/vademecum/ui_elements/ConteudoBusca';
import type { CategoriaKey } from '@/components/vademecum/ui_elements/CategoriaFiltroBar'; // Still used for type, but we could redefine it

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
  onSelectLei: (lei: { tipo: string; leiId: string; nome: string; descricao: string; tabela_nome: string; artigoNumero?: string }) => void;
}

type UnifiedTab = 'tudo' | 'leis' | 'animacao' | 'audioaula' | 'videoaula' | 'livro' | 'jurisprudencia' | 'blog' | 'resumo' | 'noticia' | 'obra' | 'dicionario' | 'sumula' | 'tese' | 'informativo' | 'pesquisa';

const TAB_LABELS: Record<UnifiedTab, string> = {
  tudo: 'Tudo',
  leis: 'Leis',
  animacao: 'Animações',
  audioaula: 'Audioaulas',
  videoaula: 'Videoaulas',
  livro: 'Livros',
  jurisprudencia: 'Jurisprudência',
  blog: 'Blog',
  resumo: 'Resumos',
  noticia: 'Notícias',
  obra: 'Filmes',
  dicionario: 'Dicionário',
  sumula: 'Súmulas',
  tese: 'Teses',
  informativo: 'Informativos',
  pesquisa: 'Pesquisas prontas',
};

const UNIFIED_TABS: UnifiedTab[] = [
  'tudo', 'leis', 'animacao', 'audioaula', 'videoaula', 'livro', 'jurisprudencia', 'blog', 'resumo', 
  'noticia', 'obra', 'dicionario', 'sumula', 'tese', 'informativo', 'pesquisa'
];

// Prioridade padrão de relevância (fallback quando não há histórico de buscas)
const DEFAULT_ORDER = ['cf88', 'cp', 'cc', 'cpc', 'cpp', 'ctn', 'cdc', 'clt', 'eca', 'ctb', 'ei', 'epd'];

const getRankedTopLeis = (limit = 12) => {
  const popularIds = getPopularLeiIds();
  const order = [...popularIds, ...DEFAULT_ORDER.filter((id) => !popularIds.includes(id))];
  const byId = new Map(LEIS_CATALOG.map((l) => [l.id, l]));
  const ranked: typeof LEIS_CATALOG = [];
  for (const id of order) {
    const lei = byId.get(id);
    if (lei && !ranked.includes(lei)) ranked.push(lei);
    if (ranked.length >= limit) break;
  }
  return ranked;
};

const sortByRelevance = <T extends { id: string }>(list: T[]) => {
  const popular = getPopularLeiIds();
  const order = [...popular, ...DEFAULT_ORDER.filter((id) => !popular.includes(id))];
  return [...list].sort((a, b) => {
    const ai = order.indexOf(a.id);
    const bi = order.indexOf(b.id);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
};

const precompiledSiglas = new Map<string, RegExp>();
const getSiglaRegex = (sigla: string) => {
  if (!precompiledSiglas.has(sigla)) {
    const escaped = sigla.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    precompiledSiglas.set(sigla, new RegExp(`\\b${escaped}\\b`, 'i'));
  }
  return precompiledSiglas.get(sigla)!;
};

const identificarLeiPorTexto = (text: string) => {
  const artMatch = text.match(/art(?:igo)?\.?\s*(\d+[-a-zA-Z]*)/i);
  const artigoNumero = artMatch ? artMatch[1] : undefined;

  const catalog = [...LEIS_CATALOG].sort((a, b) => b.sigla.length - a.sigla.length);
  for (const lei of catalog) {
    if (!lei.sigla) continue;
    const regex = getSiglaRegex(lei.sigla);
    if (regex.test(text)) {
      return { lei, artigoNumero };
    }
  }
  return null;
};

const SearchOverlay = ({ open, onClose, onSelectLei }: SearchOverlayProps) => {
  const [query, setQuery] = useState('');
  const [forceInstant, setForceInstant] = useState(false);
  const debouncedQuery = query;
  
  const [activeTab, setActiveTab] = useState<UnifiedTab>('tudo');
  
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const voice = useVoiceInput((text) => {
    setForceInstant(false);
    setQuery((prev) => (prev ? prev + ' ' : '') + text);
  });
  const [favVersion, setFavVersion] = useState(0);

  useEffect(() => {
    const h = () => setFavVersion((v) => v + 1);
    window.addEventListener(LEIS_FAVORITOS_EVENT, h);
    return () => window.removeEventListener(LEIS_FAVORITOS_EVENT, h);
  }, []);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
      setQuery('');
      setForceInstant(false);
      window.dispatchEvent(new CustomEvent('direitoprime:bottom-nav-visibility', { detail: { hidden: true } }));
    } else {
      document.body.style.overflow = '';
      window.dispatchEvent(new CustomEvent('direitoprime:bottom-nav-visibility', { detail: { hidden: false } }));
    }
    return () => {
      document.body.style.overflow = '';
      window.dispatchEvent(new CustomEvent('direitoprime:bottom-nav-visibility', { detail: { hidden: false } }));
    };
  }, [open]);

  useEffect(() => {
    const handler = (e: Event) => {
      const s = (e as CustomEvent<string>).detail;
      if (typeof s === 'string') {
        setForceInstant(true);
        setQuery(s);
      }
    };
    window.addEventListener('search:sugestao', handler);
    return () => window.removeEventListener('search:sugestao', handler);
  }, []);

  const isLeisMode = activeTab === 'leis' || activeTab === 'tudo';

  const filteredByNumero = useFuzzySearch(LEIS_CATALOG, isLeisMode ? debouncedQuery : '', {
    keys: ['descricao', 'sigla', 'nome', 'tags'],
    threshold: 0.25,
    limit: 15,
  });

  const leiNumericResults = useMemo(() => {
    if (!isLeisMode) return [] as typeof LEIS_CATALOG;
    const raw = debouncedQuery.trim();
    if (!raw) return [];
    
    const digits = raw.replace(/[^\d]/g, '');
    const cleanRaw = raw.toLowerCase().replace(/[^\w]/g, '');
    
    return LEIS_CATALOG.filter((l) => {
      const siglaClean = (l.sigla || '').toLowerCase().replace(/[^\w]/g, '');
      if (cleanRaw.length >= 2 && siglaClean === cleanRaw) return true;
      
      if (digits.length >= 2) {
        const descDigits = (l.descricao || '').replace(/[^\d]/g, '');
        if (descDigits.includes(digits)) return true;
      }
      return false;
    });
  }, [isLeisMode, debouncedQuery]);

  const leiResults = useMemo(() => {
    if (!isLeisMode || !debouncedQuery.trim()) return [] as typeof LEIS_CATALOG;
    const seen = new Set<string>();
    const merged: typeof LEIS_CATALOG = [];
    
    for (const l of leiNumericResults) {
      if (!seen.has(l.id)) { seen.add(l.id); merged.push(l); }
    }
    for (const l of filteredByNumero) {
      if (!seen.has(l.id)) { seen.add(l.id); merged.push(l); }
    }
    return merged.slice(0, 40);
  }, [isLeisMode, debouncedQuery, leiNumericResults, filteredByNumero]);

  const artigoQueryDigits = useMemo(() => (debouncedQuery.match(/\d+[-a-zA-Z]*/)?.[0] || '').replace(/^[a-zA-Z]+/, ''), [debouncedQuery]);
  const leiSearchTerm = useMemo(() => debouncedQuery
    .toLowerCase()
    .replace(/\d+[-a-zA-Z]*/g, '')
    .replace(/art(?:igo)?\.?/gi, '')
    .replace(/\b(paragrafo|parágrafo)\b/gi, '')
    .trim(), [debouncedQuery]);

  const baseArtigoLeis = useMemo(() => sortByRelevance(
    LEIS_CATALOG.filter((l) => l.tipo === 'constituicao' || l.tipo === 'codigo' || l.tipo === 'estatuto')
  ), []);

  const artigoLeis = useMemo(() => {
    if (!isLeisMode || !artigoQueryDigits) return [];
    if (!leiSearchTerm) return baseArtigoLeis;
    const matched = baseArtigoLeis.filter((l) =>
      l.nome.toLowerCase().includes(leiSearchTerm) ||
      l.descricao.toLowerCase().includes(leiSearchTerm) ||
      leiSearchTerm.includes(l.sigla.toLowerCase()) ||
      l.sigla.toLowerCase() === leiSearchTerm
    );
    return matched.length > 0 ? matched : baseArtigoLeis;
  }, [isLeisMode, artigoQueryDigits, leiSearchTerm, baseArtigoLeis]);

  const placeholder = voice.listening
    ? 'Ouvindo…'
    : 'Pesquise artigos, leis, conteúdo, jurisprudência...';

  const emitSelect = useCallback((lei: typeof LEIS_CATALOG[number], artigoNumero?: string) => {
    bumpLeiSearch(lei.id);
    track('search_lei_selecionada', {
      lei_id: lei.id,
      lei_nome: lei.nome,
      modo: activeTab,
      artigo_numero: artigoNumero,
      query: debouncedQuery.trim().slice(0, 80),
    });
    onSelectLei({
      tipo: lei.tipo,
      leiId: lei.id,
      nome: lei.nome,
      descricao: lei.descricao,
      tabela_nome: lei.tabela_nome,
      artigoNumero,
    });
    onClose();
  }, [activeTab, debouncedQuery, onSelectLei, onClose]);

  const openArtigoInLei = useCallback((lei: typeof LEIS_CATALOG[number]) => {
    emitSelect(lei, artigoQueryDigits);
  }, [emitSelect, artigoQueryDigits]);

  const getConteudoBuscaProps = () => {
    if (activeTab === 'tudo') return { grupo: 'tudo' as const, categoria: 'tudo' as CategoriaKey };
    if (activeTab === 'jurisprudencia') return { grupo: 'jurisprudencia' as const, categoria: 'tudo' as CategoriaKey };
    
    // É uma categoria específica
    const isJurisCategory = ['sumula', 'tese', 'informativo', 'pesquisa'].includes(activeTab);
    return {
      grupo: (isJurisCategory ? 'jurisprudencia' : 'conteudo') as 'tudo' | 'conteudo' | 'jurisprudencia',
      categoria: activeTab as CategoriaKey
    };
  };

  const overlayContent = (
    <PrimeBottomSheet
      open={open}
      onClose={onClose}
      zIndex={100}
      className="lg:top-[10%] lg:bottom-auto lg:h-[80vh] lg:max-w-[800px] lg:mx-auto lg:rounded-2xl lg:shadow-2xl"
    >
          {/* Header estilizado seguindo o padrão da tela de Resumos */}
          <div className="bg-hero-panel px-4 pb-4 pt-[calc(0.5rem+var(--sai-top))] shrink-0 shadow-md">
            <div 
              className="flex items-center justify-center w-full h-8 cursor-grab active:cursor-grabbing touch-none"
              >
              <div className="w-12 h-1.5 rounded-full bg-white/30" />
            </div>
            <div className="flex items-center gap-2.5">
              <button
                onClick={onClose}
                aria-label="Fechar busca"
                className="w-11 h-11 rounded-full bg-black/40 border border-white/20 flex items-center justify-center active:opacity-70 transition shrink-0"
              >
                <ChevronDown className="w-6 h-6 text-white" />
              </button>
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/70" />
                <input
                  ref={inputRef}
                  autoFocus
                  value={voice.listening && voice.partial ? voice.partial : query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (voice.listening && voice.toggle) voice.toggle(); // desativa voz ao digitar manualmente
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      const firstResult = document.querySelector('.search-result-btn') as HTMLElement;
                      firstResult?.focus();
                    }
                  }}
                  placeholder={placeholder}
                  className="w-full h-12 pl-11 pr-10 rounded-2xl bg-black/40 border border-white/25 text-white placeholder:text-white/50 outline-none focus:border-white/40 transition-colors"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    aria-label="Limpar busca"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={voice.toggle}
                aria-label={voice.listening ? "Parar gravação" : "Pesquisar por voz"}
                className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center shadow-lg active:opacity-70 transition ${
                  voice.listening
                    ? "bg-red-500 text-white animate-pulse shadow-red-500/40"
                    : "bg-black/40 border border-white/25 text-white hover:bg-black/50"
                }`}
              >
                {voice.listening ? <MicOff className="w-5 h-5" strokeWidth={2.4} /> : <Mic className="w-5 h-5" strokeWidth={2.4} />}
              </button>
            </div>

            {/* Menu de alternância de abas */}
            <div className="mt-3 flex items-center gap-1 p-1 rounded-full bg-black/30 border border-white/15 overflow-x-auto hide-scrollbar">
              {UNIFIED_TABS.map((tab) => {
                const active = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => {
                      track('search_tab_selecionada', { tab });
                      setActiveTab(tab);
                    }}
                    className={`shrink-0 px-3.5 py-2 rounded-full text-[11px] uppercase tracking-wide font-bold transition-all ${
                      active
                        ? "bg-white text-black shadow-sm"
                        : "text-white/70 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {TAB_LABELS[tab]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Results */}
          <div className="flex-1 overflow-y-auto px-2 pb-[45vh] relative border-t border-border/50 pt-2">
            
            {/* Conteúdo dinâmico da busca do Supabase (Videoaulas, Livros, Jurisprudência, etc) */}
            {activeTab !== 'leis' && (
              <ConteudoBusca 
                query={debouncedQuery} 
                onNavigate={onClose} 
                {...getConteudoBuscaProps()} 
              />
            )}

            {isLeisMode && (() => {
              const temTextoSemNumero = !artigoQueryDigits && debouncedQuery.trim().length >= 1;
              const leisPorTexto = temTextoSemNumero ? leiResults : [];
              return (
              <div className="space-y-2 mb-4">
                {!artigoQueryDigits && !temTextoSemNumero && activeTab === 'leis' && (
                  <div className="px-4 py-8 space-y-4">
                    <div className="text-center space-y-2">
                      <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center">
                        <Search className="w-7 h-7 text-primary" />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Pesquise por qualquer lei ou código. Você pode usar siglas (ex: CF, CP, CDC) ou o número da lei (ex: 8078).
                      </p>
                    </div>
                  </div>
                )}
                {temTextoSemNumero && (
                  <>
                    {leisPorTexto.length > 0 ? (
                      <>
                        <p className="text-xs uppercase tracking-wider text-muted-foreground py-2 px-3 font-semibold mt-2">
                          {activeTab === 'tudo' ? 'Leis Populares e Resultados Locais' : 'Leis encontradas'}
                        </p>
                        {leisPorTexto.map((lei) => {
                          const fav = isFavorito(lei.id);
                          return (
                          <div
                            key={lei.id + ':' + favVersion}
                            className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-card border border-border hover:border-primary/40 transition-all"
                          >
                            <button
                              onClick={() => emitSelect(lei)}
                              onKeyDown={(e) => {
                                if (e.key === 'ArrowDown') {
                                  e.preventDefault();
                                  const next = e.currentTarget.parentElement?.nextElementSibling?.querySelector('.search-result-btn') as HTMLElement;
                                  next?.focus();
                                } else if (e.key === 'ArrowUp') {
                                  e.preventDefault();
                                  const prev = e.currentTarget.parentElement?.previousElementSibling?.querySelector('.search-result-btn') as HTMLElement;
                                  if (prev) prev.focus();
                                  else inputRef.current?.focus();
                                }
                              }}
                              className="search-result-btn flex items-center gap-4 flex-1 min-w-0 text-left outline-none focus:ring-2 focus:ring-primary rounded-lg"
                            >
                              <div className="w-12 h-12 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0">
                                <span className="text-xs font-bold text-red-500">{lei.sigla}</span>
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-base font-semibold text-foreground truncate">{lei.nome}</p>
                                <p className="text-sm text-muted-foreground truncate">{lei.descricao}</p>
                              </div>
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); toggleFavorito({ tipo: lei.tipo, leiId: lei.id, nome: lei.nome, descricao: lei.descricao, tabela_nome: lei.tabela_nome }); }}
                              aria-label={fav ? 'Remover dos favoritos' : 'Favoritar lei'}
                              className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 active:opacity-70 transition-transform ${fav ? 'text-primary' : 'text-muted-foreground'}`}
                            >
                              <Heart className={`w-6 h-6 ${fav ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                          );
                        })}
                      </>
                    ) : activeTab === 'leis' ? (
                      <div className="px-4 py-12 text-center space-y-3">
                        <div className="w-14 h-14 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                          <Search className="w-7 h-7 text-primary/60" />
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Nenhuma lei encontrada para "{query}".
                        </p>
                      </div>
                    ) : null}
                  </>
                )}
                {artigoQueryDigits && (
                  <>
                    <p className="text-sm uppercase tracking-wider text-muted-foreground py-2 px-3">
                      Artigo {artigoQueryDigits} em… (por relevância)
                    </p>
                    <div className="flex flex-col gap-2">
{artigoLeis.map((lei, i) => (
                      <button
                        key={lei.id}
                        onClick={() => openArtigoInLei(lei)}
                        className="w-full flex items-center gap-4 p-3.5 rounded-xl bg-card border border-border hover:border-primary/40 transition-all text-left animate-in fade-in slide-in-from-right-4" style={{ animationFillMode: 'both', animationDelay: `${i * 30}ms` }}
                      >
                        <div className="w-12 h-12 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0">
                          <span className="text-xs font-bold text-red-500">{lei.sigla}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-base font-semibold text-foreground truncate">{lei.nome}</p>
                          <p className="text-sm text-muted-foreground truncate">{lei.descricao}</p>
                        </div>
                        <div className="shrink-0 px-3 py-1.5 rounded-md bg-primary/10 text-primary text-sm font-bold">
                          Art. {artigoQueryDigits}
                        </div>
                      </button>
                    ))}
</div>
                  </>
                )}
              </div>
              );
            })()}

          </div>

    </PrimeBottomSheet>
  );

  return typeof document !== 'undefined' ? createPortal(overlayContent, document.body) : overlayContent;
};

export default SearchOverlay;
