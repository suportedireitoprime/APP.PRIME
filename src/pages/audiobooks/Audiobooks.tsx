import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Headphones,
  Clock,
  Search,
  X,
  Bookmark,
  Check,
  ChevronRight,
  Heart,
  History,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/nativeHaptics";
import {
  AUDIOBOOKS_CATALOGO,
  AudiobookLivro,
} from "@/data/audiobooksCatalogo";
import { criarLivroPlayerResumo, getResumoForLivro } from "@/data/audiobooksResumosMap";
import { resolveAudiobookCover, AUDIOBOOK_FALLBACK_COVER } from "@/lib/audiobookCovers";
import { AudiobookDetailSheet } from "@/components/audiobooks/AudiobookDetailSheet";
import { AudiobookModalidadeDialog } from "@/components/audiobooks/AudiobookModalidadeDialog";
import {
  AudiobooksQuickActionSheet,
  AudiobookQuickActionType,
} from "@/components/audiobooks/AudiobooksQuickActionSheet";
import { audiobooksTracking } from "@/lib/audiobooksTracking";
import { useAudiobookPlayer } from "@/contexts/AudiobookPlayerContext";
import { hydrateAudiobook } from "@/lib/audiobooksLoader";
import { useSubscription } from "@/hooks/useSubscription";
import { FreemiumUpgradeSheet, PremiumCrownBadge } from "@/components/subscription/FreemiumUpgradeSheet";
import { isExploradoresDeCavernas } from "@/lib/freemiumRules";

export type AudiobookCategoriaTab = "todos" | "classicos" | "lideranca" | "fora_da_toga" | "oratoria";

export function getAudiobookCategoria(livro: AudiobookLivro): "classicos" | "lideranca" | "fora_da_toga" | "oratoria" {
  const t = (livro.titulo || "").toLowerCase();
  const id = (livro.id || "").toLowerCase();
  const tagsStr = (livro.tags || []).join(" ").toLowerCase();

  if (
    t.includes("discurso") ||
    t.includes("oratória") ||
    t.includes("oratoria") ||
    t.includes("retórica") ||
    t.includes("retorica") ||
    t.includes("falar em público") ||
    t.includes("comunic") ||
    id.includes("discurso") ||
    id.includes("oratoria") ||
    tagsStr.includes("oratória") ||
    tagsStr.includes("oratoria")
  ) {
    return "oratoria";
  }

  if (
    t.includes("monge") ||
    t.includes("arte da guerra") ||
    t.includes("virando a própria mesa") ||
    t.includes("meta: um processo") ||
    t.includes("príncipe") ||
    t.includes("principe") ||
    t.includes("liderança") ||
    t.includes("lideranca") ||
    t.includes("gestão") ||
    t.includes("gestao") ||
    id.includes("monge") ||
    id.includes("arte-da-guerra") ||
    id.includes("virando") ||
    id.includes("meta") ||
    tagsStr.includes("liderança") ||
    tagsStr.includes("lideranca")
  ) {
    return "lideranca";
  }

  if (
    t.includes("revolução dos bichos") ||
    t.includes("1984") ||
    t.includes("como as democracias") ||
    t.includes("mundo assombrado") ||
    t.includes("mundo de sofia") ||
    t.includes("o processo") ||
    t.includes("advogado do diabo") ||
    t.includes("riqueza das nações") ||
    t.includes("crime e castigo") ||
    id.includes("1984") ||
    id.includes("revolucao") ||
    id.includes("processo") ||
    id.includes("democracias") ||
    id.includes("sofia") ||
    id.includes("assombrado") ||
    id.includes("diabo") ||
    id.includes("riqueza") ||
    id.includes("crime-e-castigo")
  ) {
    return "fora_da_toga";
  }

  return "classicos";
}

export function getAudiobookDuracaoBadge(livro: AudiobookLivro): string {
  if (livro.duracaoTotalFormatada && livro.duracaoTotalFormatada.includes("min")) {
    return livro.duracaoTotalFormatada.replace("~", "").trim();
  }
  if (livro.duracaoTotalSegundos && livro.duracaoTotalSegundos > 0) {
    return `${Math.round(livro.duracaoTotalSegundos / 60)} min`;
  }
  const resumo = getResumoForLivro(livro);
  if (resumo?.duracaoFormatada) {
    return resumo.duracaoFormatada.replace("~", "").trim();
  }
  if (livro.totalCapitulos && livro.totalCapitulos > 0) {
    return `${livro.totalCapitulos * 10} min`;
  }
  return "35 min";
}

export function formatDuracaoComNumeros(duracao: string, corNumero = "#C084FC") {
  if (!duracao) return null;
  const parts = duracao.split(/(\d+)/);
  return parts.map((part, i) =>
    /^\d+$/.test(part) ? (
      <span key={i} className="font-extrabold font-mono" style={{ color: corNumero }}>
        {part}
      </span>
    ) : (
      <span key={i} className="text-white/60 font-mono">
        {part}
      </span>
    )
  );
}

export const formatDuracaoComNumerosRoxos = (duracao: string) =>
  formatDuracaoComNumeros(duracao, "#C084FC");

const CATEGORIA_FILTROS: Array<{ id: AudiobookCategoriaTab; label: string }> = [
  { id: "todos", label: "Todos" },
  { id: "classicos", label: "Clássicos" },
  { id: "lideranca", label: "Liderança" },
  { id: "fora_da_toga", label: "Fora da Toga" },
  { id: "oratoria", label: "Oratória" },
];

export default function AudiobooksPage() {
  const navigate = useNavigate();
  const player = useAudiobookPlayer();
  const { isPremium } = useSubscription();
  const [showUpgradeSheet, setShowUpgradeSheet] = useState(false);

  const isAudiobookLocked = useCallback(
    (livro?: AudiobookLivro | null) => !isPremium && !!livro && !isExploradoresDeCavernas(livro.titulo),
    [isPremium]
  );

  const [livroSelecionado, setLivroSelecionado] = useState<AudiobookLivro | null>(() => {
    if (typeof window !== "undefined") {
      const idParam = new URLSearchParams(window.location.search).get("livro");
      if (idParam) {
        return AUDIOBOOKS_CATALOGO.find((b) => b.id === idParam) ?? null;
      }
    }
    return null;
  });

  useEffect(() => {
    document.title = "Audiobooks Jurídicos — Direito Prime";
    if (livroSelecionado && livroSelecionado.status === "disponivel" && (!livroSelecionado.capitulos || livroSelecionado.capitulos.length === 0)) {
      void hydrateAudiobook(livroSelecionado).then((full) => {
        setLivroSelecionado((curr) => (curr && curr.id === full.id ? full : curr));
      });
    }
  }, [livroSelecionado?.id]);

  const [livroModalidade, setLivroModalidade] = useState<AudiobookLivro | null>(null);
  const [activeQuickSheet, setActiveQuickSheet] = useState<AudiobookQuickActionType | null>(null);

  const [favIds, setFavIds] = useState<Set<string>>(() =>
    new Set(audiobooksTracking.getFavoritos().map((f) => f.id))
  );

  const [notificados, setNotificados] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("audiobooks_notificacoes");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [termoBusca, setTermoBusca] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState<AudiobookCategoriaTab>("todos");

  const abrirCapitulo = useCallback((index: number, livroAlvo?: AudiobookLivro) => {
    haptic.selection();
    const targetLivro = livroAlvo || livroSelecionado;
    setLivroSelecionado(null);
    setActiveQuickSheet(null);
    if (targetLivro) {
      player.tocarLivro(targetLivro, index);
    }
  }, [livroSelecionado, player]);

  const abrirResumo = useCallback((livroAlvo: AudiobookLivro, capIdx = 0) => {
    haptic.selection();
    const livroResumo = criarLivroPlayerResumo(livroAlvo);
    setLivroSelecionado(null);
    setActiveQuickSheet(null);
    player.tocarLivro(livroResumo, capIdx);
  }, [player]);

  const toggleFavorito = useCallback((livro: AudiobookLivro, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    haptic.impact();
    const added = audiobooksTracking.toggleFavorito(livro);
    setFavIds(new Set(audiobooksTracking.getFavoritos().map((f) => f.id)));
    if (added) {
      toast.success(`"${livro.titulo}" adicionado aos favoritos!`);
    } else {
      toast.info(`"${livro.titulo}" removido dos favoritos.`);
    }
  }, []);

  const toggleNotificacao = useCallback((livroId: string, titulo: string) => {
    haptic.impact();
    setNotificados((prev) => {
      const novoEstado = !prev[livroId];
      const atualizado = { ...prev, [livroId]: novoEstado };
      try {
        localStorage.setItem("audiobooks_notificacoes", JSON.stringify(atualizado));
      } catch {
        /* ignore */
      }
      if (novoEstado) {
        toast.success(`Lembrete ativado para "${titulo}".`);
      } else {
        toast.info("Lembrete removido.");
      }
      return atualizado;
    });
  }, []);

  const handleCardClick = useCallback((livro: AudiobookLivro) => {
    if (isAudiobookLocked(livro)) {
      haptic.impact("medium");
      setShowUpgradeSheet(true);
      return;
    }
    haptic.selection();
    if (livro.status === "disponivel" && (!livro.capitulos || livro.capitulos.length === 0)) {
      void hydrateAudiobook(livro);
    }
    setLivroModalidade(livro);
  }, [isAudiobookLocked]);

  const livrosFiltrados = useMemo(() => {
    const q = termoBusca.trim().toLowerCase();
    return AUDIOBOOKS_CATALOGO.filter((livro) => {
      if (filtroCategoria !== "todos" && getAudiobookCategoria(livro) !== filtroCategoria) {
        return false;
      }
      if (!q) return true;
      const hay = `${livro.titulo} ${livro.autor || ""} ${livro.subtitulo || ""} ${(livro.tags || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }, [termoBusca, filtroCategoria]);

  return (
    <div className="min-h-dvh bg-[#0D0D0D] text-white relative overflow-x-hidden pb-[calc(6.5rem+var(--sai-bottom,env(safe-area-inset-bottom,0px)))]">
      {/* Cabeçalho compacto em lista */}
      <header className="sticky top-0 z-30 bg-[#0D0D0D]/92 backdrop-blur-xl border-b border-white/[0.08] pt-[calc(0.6rem+var(--sai-top,env(safe-area-inset-top,0px)))] pb-3 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                navigate(-1);
              }}
              aria-label="Voltar"
              className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center bg-white/[0.06] hover:bg-white/10 border border-white/10 text-white shrink-0 transition cursor-pointer"
            >
              <ArrowLeft className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.4} />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                Audiobooks
              </h1>
              <p className="text-xs text-zinc-400">
                {livrosFiltrados.length} {livrosFiltrados.length === 1 ? "obra" : "obras"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                setActiveQuickSheet("favoritos");
              }}
              aria-label="Favoritos"
              className="w-11 h-11 rounded-full bg-white/[0.06] hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-200 transition cursor-pointer"
            >
              <Heart className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                setActiveQuickSheet("recentes");
              }}
              aria-label="Recentes"
              className="w-11 h-11 rounded-full bg-white/[0.06] hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-200 transition cursor-pointer"
            >
              <History className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-4 space-y-4">
        {/* Busca */}
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            placeholder="Buscar audiobook por título ou autor…"
            className="w-full pl-10 pr-10 h-12 text-sm rounded-xl bg-zinc-900/90 border border-white/10 text-white placeholder-zinc-500 focus:outline-none focus:border-white/30 transition-colors"
          />
          {termoBusca && (
            <button
              type="button"
              onClick={() => setTermoBusca("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
              aria-label="Limpar busca"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filtros por categoria */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {CATEGORIA_FILTROS.map((cat) => {
            const active = filtroCategoria === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  haptic.selection();
                  setFiltroCategoria(cat.id);
                }}
                className={cn(
                  "shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer",
                  active
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                    : "bg-zinc-900 text-zinc-300 hover:text-white border border-white/10"
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Lista de Audiobooks */}
        {livrosFiltrados.length === 0 ? (
          <div className="py-16 text-center text-zinc-400 text-sm bg-zinc-900/50 border border-white/10 rounded-2xl px-4">
            <Headphones className="w-8 h-8 text-zinc-500 mx-auto mb-3" />
            <p className="font-semibold text-white">Nenhum audiobook encontrado</p>
            <button
              type="button"
              onClick={() => {
                setTermoBusca("");
                setFiltroCategoria("todos");
              }}
              className="mt-3 px-4 py-1.5 rounded-full bg-primary text-primary-foreground text-xs font-semibold"
            >
              Ver todos
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {livrosFiltrados.map((livro, index) => {
              const isDisponivel = livro.status === "disponivel";
              const isFav = favIds.has(livro.id);
              const locked = isAudiobookLocked(livro);

              return (
                <div
                  key={livro.id}
                  onClick={() => handleCardClick(livro)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleCardClick(livro);
                    }
                  }}
                  aria-label={`Abrir audiobook ${livro.titulo}${livro.autor ? ` de ${livro.autor}` : ""}`}
                  className="group flex items-center gap-3.5 p-3 rounded-2xl bg-[#141416] hover:bg-[#1B1B1F] border border-white/10 hover:border-white/20 transition-all cursor-pointer select-none text-left w-full active:scale-[0.99]"
                >
                  <div className="relative w-[68px] sm:w-[76px] aspect-[3/4.2] rounded-xl overflow-hidden bg-zinc-950 border border-white/10 shrink-0">
                    <img
                      src={resolveAudiobookCover(livro.capaUrl)}
                      alt={livro.titulo}
                      loading={index < 6 ? "eager" : "lazy"}
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.src = AUDIOBOOK_FALLBACK_COVER;
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-1.5 left-1.5 z-10 pointer-events-none">
                      {isDisponivel ? (
                        <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow border border-emerald-300/40">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      ) : (
                        <div className="w-4 h-4 rounded-full bg-black/80 border border-amber-500/40 text-amber-300 flex items-center justify-center shadow">
                          <Clock className="w-2.5 h-2.5 stroke-[2.2]" />
                        </div>
                      )}
                    </div>
                    {locked && (
                      <PremiumCrownBadge className="absolute top-1.5 right-1.5 z-10 pointer-events-none" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                    <div>
                      <p className="font-sans text-white text-sm sm:text-[15px] font-semibold leading-snug line-clamp-2 group-hover:text-zinc-100">
                        {livro.titulo}
                      </p>
                      {livro.autor && (
                        <p className="text-xs text-zinc-400 truncate mt-0.5">
                          {livro.autor} {livro.ano && `• ${livro.ano}`}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-400">
                          <Clock className="w-3 h-3 text-purple-400" />
                          {getAudiobookDuracaoBadge(livro)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => toggleFavorito(livro, e)}
                          aria-label={isFav ? "Remover dos favoritos" : "Salvar nos favoritos"}
                          className="p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
                        >
                          <Bookmark
                            className={cn(
                              "w-3.5 h-3.5",
                              isFav ? "fill-amber-400 text-amber-400" : "text-zinc-500 hover:text-zinc-300"
                            )}
                          />
                        </button>
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-200 group-hover:text-zinc-950 px-3 py-1 rounded-full bg-white/10 group-hover:bg-white transition-colors">
                        <Headphones className="w-3.5 h-3.5" />
                        <span>{isDisponivel ? "Ouvir" : "Em breve"}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <AudiobooksQuickActionSheet
        activeSheet={activeQuickSheet}
        onClose={() => setActiveQuickSheet(null)}
        onSelectLivro={handleCardClick}
        onPlayLivro={(livro, idx) => {
          if (isAudiobookLocked(livro)) {
            haptic.impact("medium");
            setShowUpgradeSheet(true);
            return;
          }
          player.tocarLivro(livro, idx ?? 0);
        }}
        onPlayResumo={(livro, idx) => {
          if (isAudiobookLocked(livro)) {
            haptic.impact("medium");
            setShowUpgradeSheet(true);
            return;
          }
          abrirResumo(livro, idx ?? 0);
        }}
      />

      <AudiobookModalidadeDialog
        open={!!livroModalidade}
        livro={livroModalidade}
        onClose={() => setLivroModalidade(null)}
        onSelectCompleto={(livro) => {
          setLivroModalidade(null);
          setLivroSelecionado(livro);
          if (livro.status === "disponivel" && (!livro.capitulos || livro.capitulos.length === 0)) {
            void hydrateAudiobook(livro).then((full) => {
              setLivroSelecionado((curr) => (curr && curr.id === full.id ? full : curr));
            });
          }
        }}
        onSelectResumo={(livro) => {
          setLivroModalidade(null);
          abrirResumo(livro);
        }}
      />

      <AudiobookDetailSheet
        open={!!livroSelecionado}
        livro={livroSelecionado}
        onClose={() => setLivroSelecionado(null)}
        onPlayCapitulo={(index, livroAlvo) => {
          abrirCapitulo(index, livroAlvo || livroSelecionado || undefined);
        }}
        onPlayResumo={abrirResumo}
        progressoSalvo={
          livroSelecionado
            ? (() => {
                try {
                  const raw = localStorage.getItem(`audiobook_prog_${livroSelecionado.id}`);
                  return raw ? JSON.parse(raw) : null;
                } catch {
                  return null;
                }
              })()
            : null
        }
        isNotificado={livroSelecionado ? !!notificados[livroSelecionado.id] : false}
        onToggleNotificacao={toggleNotificacao}
      />

      <FreemiumUpgradeSheet
        open={showUpgradeSheet}
        onClose={() => setShowUpgradeSheet(false)}
        title="Audiobooks Exclusivos Prime"
        description='No plano gratuito, o audiobook "O Caso dos Exploradores de Cavernas" está liberado. Assine o Direito Prime para ouvir todo o catálogo.'
        limitHint="1 audiobook gratuito · Demais obras liberadas no Prime"
      />
    </div>
  );
}
