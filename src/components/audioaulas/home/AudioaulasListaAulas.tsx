import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Play,
  Pause,
  Heart,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  Headphones,
  Sparkles,
  Crown,
  FileText,
  Route,
  List,
  Layers,
  CheckCircle2,
  Clock,
  Check,
  Zap,
  Search,
  Mic,
} from "lucide-react";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { PageHeader } from "@/components/vademecum/navigation/PageHeader";
import { Input } from "@/components/ui/input";
import { BotaoDownloadAudio } from "./BotaoDownloadAudio";
import { capaDaArea, decomporTituloCapitulo } from "@/lib/audioaulasHelper";
import { getAreaCover } from "@/lib/areasDireitoCovers";
import { getDisciplinaVisualTheme } from "@/lib/disciplinasTheme";
import { type AulaAudio, audioIdOf, useAudioaulasPlayer } from "@/contexts/AudioaulasPlayerContext";
import { useAudioaulasProgresso, type ProgressoAulaItem } from "@/lib/audioaulaProgresso";
import { CapaOtimizada } from "./CapaOtimizada";
import { motion, AnimatePresence } from "framer-motion";
import { useSubscription } from "@/hooks/useSubscription";
import { FreemiumUpgradeSheet } from "@/components/subscription/FreemiumUpgradeSheet";
import { isItemLockedByIndex } from "@/lib/freemiumRules";
import { haptic } from "@/lib/nativeHaptics";
import { cn } from "@/lib/utils";
import { getAreaThemePalette } from "@/lib/areasDireitoIcons";
import { resetGlobalScroll } from "@/lib/scrollUtils";
import {
  EqualizadorAnimado,
  dispararConfete,
  formatarTempoSegundos,
  formatarTituloAula,
} from "./lista/audioaulasListaUtils";
import { LinhaAula } from "./lista/LinhaAula";
import { TrilhaZigueZagueCapitulos } from "./lista/TrilhaZigueZagueCapitulos";
import { TrilhaZigueZagueAulas } from "./lista/TrilhaZigueZagueAulas";

interface AudioaulasListaAulasProps {
  areaAtual: string | null;
  aba: string;
  temasDaArea: [string, AulaAudio[]][];
  listaAba: AulaAudio[];
  busca: string;
  atualId: number | null;
  tocando: boolean;
  favoritos: Set<string>;
  alternarFavorito: (a: AulaAudio) => void;
  handleTocarAula: (a: AulaAudio) => void;
  capituloSelecionado?: string | null;
  setCapituloSelecionado?: (cap: string | null) => void;
}

export const AudioaulasListaAulas = React.memo(function AudioaulasListaAulas({
  areaAtual,
  aba,
  temasDaArea,
  listaAba,
  busca,
  atualId,
  tocando,
  favoritos,
  alternarFavorito,
  handleTocarAula,
  capituloSelecionado: capituloExterno,
  setCapituloSelecionado: setCapituloExterno,
}: AudioaulasListaAulasProps) {
  const navigate = useNavigate();
  const { isPremium } = useSubscription();
  const { mapa: mapaProgresso, alternarConcluida } = useAudioaulasProgresso();
  const {
    tempo: tempoPlayer,
    dur: durPlayer,
    velocidade: velocidadePlayer,
    setVelocidade: setVelocidadePlayer,
  } = useAudioaulasPlayer();
  const [showPremiumGate, setShowPremiumGate] = useState(false);
  const [capituloLocal, setCapituloLocal] = useState<string | null>(null);
  const [isShimmering, setIsShimmering] = useState(false);
  const [isAbaShimmering, setIsAbaShimmering] = useState(false);
  const [modoVisualizacao, setModoVisualizacao] = useState<"trilha" | "lista" | "recentes">(
    "trilha",
  );
  const [filtroStatus, setFiltroStatus] = useState<
    "todas" | "pendentes" | "andamento" | "concluidas"
  >("todas");
  const [buscaAula, setBuscaAula] = useState("");
  const [ordemAulas, setOrdemAulas] = useState<"crono" | "alpha" | "fav">("crono");

  const handleAlternarConcluidaComFeedback = useCallback(
    (id: number) => {
      const jaEstavaConcluida = !!mapaProgresso[id]?.concluida;
      alternarConcluida(id);
      if (!jaEstavaConcluida) {
        haptic.success();
        dispararConfete();
        toast.success("Aula concluída! Parabéns pelo progresso! 🎉");
      } else {
        haptic.impact("light");
        toast.info("Aula reaberta para novos estudos.");
      }
    },
    [mapaProgresso, alternarConcluida],
  );

  const palette = useMemo(() => getAreaThemePalette(areaAtual || "geral"), [areaAtual]);
  const coverUrl = useMemo(() => {
    if (!areaAtual) return capaDaArea("");
    const visualTheme = getDisciplinaVisualTheme(areaAtual);
    const areaCover = getAreaCover(areaAtual);
    return visualTheme?.fundoAssetUrl || areaCover?.cover || capaDaArea(areaAtual);
  }, [areaAtual]);

  const capituloSelecionado = capituloExterno !== undefined ? capituloExterno : capituloLocal;
  const setCapituloSelecionado = setCapituloExterno || setCapituloLocal;

  useEffect(() => {
    setFiltroStatus("todas");
    setBuscaAula("");
    setOrdemAulas("crono");
  }, [capituloSelecionado]);

  const prevCapituloRef = useRef<string | null>(capituloSelecionado);
  const prevAbaRef = useRef(aba);

  const handleSelecionarCapitulo = useCallback(
    (tema: string | null) => {
      resetGlobalScroll();
      requestAnimationFrame(() => {
        resetGlobalScroll();
      });
      setIsShimmering(true);
      setCapituloSelecionado(tema);
      if (modoVisualizacao === "recentes") {
        setModoVisualizacao("trilha");
      }
      const timer = setTimeout(() => {
        setIsShimmering(false);
        resetGlobalScroll();
      }, 120);
      return () => clearTimeout(timer);
    },
    [setCapituloSelecionado, modoVisualizacao],
  );

  useEffect(() => {
    if (capituloSelecionado !== prevCapituloRef.current) {
      prevCapituloRef.current = capituloSelecionado;
      resetGlobalScroll();
      requestAnimationFrame(() => {
        resetGlobalScroll();
      });
      if (capituloSelecionado !== null) {
        setIsShimmering(true);
        const timer = setTimeout(() => {
          setIsShimmering(false);
          resetGlobalScroll();
        }, 120);
        return () => clearTimeout(timer);
      }
    }
  }, [capituloSelecionado]);

  useEffect(() => {
    if (aba !== prevAbaRef.current) {
      prevAbaRef.current = aba;
      resetGlobalScroll();
      requestAnimationFrame(() => {
        resetGlobalScroll();
      });
      if (aba !== "aulas") {
        setIsAbaShimmering(true);
        const timer = setTimeout(() => {
          setIsAbaShimmering(false);
          resetGlobalScroll();
        }, 120);
        return () => clearTimeout(timer);
      }
    }
  }, [aba]);

  // Estado da sub-aba de transição: 'materias' vs 'pecas'
  const [subAba, setSubAba] = useState<"materias" | "pecas">("materias");

  // Reset da sub-aba ao mudar de área
  useEffect(() => {
    setSubAba("materias");
  }, [areaAtual]);

  // Separar capítulos de Matérias Teóricas vs Peças Práticas
  const { materias, pecasPraticas } = useMemo(() => {
    const isPeca = (tema: string, lista: AulaAudio[]) => {
      if (/\bpe[çc]as?\s+pr[aá]ticas?\b/i.test(tema)) return true;
      return lista.some(
        (a) =>
          /\bpe[çc]as?\s+pr[aá]ticas?\b/i.test(a.titulo || "") ||
          /\bpe[çc]as?\s+pr[aá]ticas?\b/i.test(a.tema || ""),
      );
    };

    const mats: [string, AulaAudio[]][] = [];
    const pecas: [string, AulaAudio[]][] = [];

    for (const item of temasDaArea) {
      if (isPeca(item[0], item[1])) {
        pecas.push(item);
      } else {
        mats.push(item);
      }
    }
    return { materias: mats, pecasPraticas: pecas };
  }, [temasDaArea]);

  const temPecasPraticas = pecasPraticas.length > 0;
  const subAbaEfetiva = temPecasPraticas ? subAba : "materias";

  // Sincronizar sub-aba se capítulo selecionado for peça prática
  useEffect(() => {
    if (capituloSelecionado && temPecasPraticas) {
      const estaEmPecas = pecasPraticas.some(([t]) => t === capituloSelecionado);
      if (estaEmPecas && subAba !== "pecas") {
        setSubAba("pecas");
      } else if (!estaEmPecas && subAba === "pecas") {
        setSubAba("materias");
      }
    }
  }, [capituloSelecionado, temPecasPraticas, pecasPraticas, subAba]);

  // Lista de capítulos ativa conforme a sub-aba selecionada
  const listaCapitulosAtiva = useMemo(() => {
    if (subAbaEfetiva === "pecas") return pecasPraticas;
    return materias;
  }, [subAbaEfetiva, pecasPraticas, materias]);

  // Totais de aulas por categoria
  const totalAulasMaterias = useMemo(() => {
    return materias.reduce((acc, [, lista]) => acc + lista.length, 0);
  }, [materias]);

  const totalAulasPecas = useMemo(() => {
    return pecasPraticas.reduce((acc, [, lista]) => acc + lista.length, 0);
  }, [pecasPraticas]);

  // Encontrar índice do capítulo selecionado para navegação anterior/próximo
  const capituloIdx = useMemo(() => {
    if (!capituloSelecionado) return -1;
    const idxNaAtiva = listaCapitulosAtiva.findIndex(([tema]) => tema === capituloSelecionado);
    if (idxNaAtiva >= 0) return idxNaAtiva;
    return temasDaArea.findIndex(([tema]) => tema === capituloSelecionado);
  }, [capituloSelecionado, listaCapitulosAtiva, temasDaArea]);

  const aulasDoCapitulo = useMemo(() => {
    if (!capituloSelecionado) return [];
    const item = temasDaArea.find(([tema]) => tema === capituloSelecionado);
    return item ? item[1] : [];
  }, [capituloSelecionado, temasDaArea]);

  const placeholderAula = useMemo(() => {
    if (aulasDoCapitulo.length > 0) {
      const primeiro = aulasDoCapitulo[0].titulo || "aula";
      const formatado = formatarTituloAula(primeiro);
      return `Pesquisar ${formatado.slice(0, 22).toLowerCase()}...`;
    }
    return "Pesquisar aula...";
  }, [aulasDoCapitulo]);

  const aulasProcessadas = useMemo(() => {
    let lista = [...aulasDoCapitulo];

    // Filtro por status de escuta
    if (filtroStatus === "concluidas") {
      lista = lista.filter((a) => mapaProgresso[a.id]?.concluida);
    } else if (filtroStatus === "andamento") {
      lista = lista.filter((a) => {
        const prog = mapaProgresso[a.id];
        return !prog?.concluida && (prog?.pct ?? 0) > 0;
      });
    } else if (filtroStatus === "pendentes") {
      lista = lista.filter((a) => {
        const prog = mapaProgresso[a.id];
        return !prog?.concluida && (prog?.pct ?? 0) === 0;
      });
    }

    if (buscaAula.trim()) {
      const termo = buscaAula.toLowerCase().trim();
      lista = lista.filter((a) => {
        const tit = (a.titulo || "").toLowerCase();
        const num = formatarTituloAula(a.titulo || "").toLowerCase();
        return tit.includes(termo) || num.includes(termo);
      });
    }

    if (ordemAulas === "alpha") {
      lista.sort((a, b) => {
        const titA = formatarTituloAula(a.titulo || a.tema || "");
        const titB = formatarTituloAula(b.titulo || b.tema || "");
        return titA.localeCompare(titB, "pt-BR");
      });
    } else if (ordemAulas === "fav") {
      lista = lista.filter((a) => favoritos.has(audioIdOf(a)));
    }

    return lista;
  }, [aulasDoCapitulo, filtroStatus, mapaProgresso, buscaAula, ordemAulas, favoritos]);

  const todasAulasDaArea = useMemo(() => {
    return temasDaArea.flatMap(([, lista]) => lista);
  }, [temasDaArea]);

  const aulasRecentes = useMemo(() => {
    return todasAulasDaArea
      .filter((a) => {
        const prog = mapaProgresso[a.id];
        return (
          prog &&
          ((prog.tempo && prog.tempo > 3) ||
            prog.concluida ||
            (prog.pct && prog.pct > 0) ||
            (prog.timestamp && prog.timestamp > 0))
        );
      })
      .sort((a, b) => {
        const tA = mapaProgresso[a.id]?.timestamp ?? 0;
        const tB = mapaProgresso[b.id]?.timestamp ?? 0;
        return tB - tA;
      });
  }, [todasAulasDaArea, mapaProgresso]);

  const metricasArea = useMemo(() => {
    const total = todasAulasDaArea.length;
    let concluidas = 0;
    let tempoTotalOuvidoSegundos = 0;
    let ultimaAulaOuvida: { aula: AulaAudio; prog: ProgressoAulaItem } | null = null;
    let maiorTimestamp = 0;

    for (const aula of todasAulasDaArea) {
      const prog = mapaProgresso[aula.id];
      if (prog) {
        if (prog.concluida) concluidas++;
        tempoTotalOuvidoSegundos += prog.tempo || 0;
        if (
          prog.timestamp &&
          prog.timestamp > maiorTimestamp &&
          !prog.concluida &&
          (prog.pct || 0) > 0
        ) {
          maiorTimestamp = prog.timestamp;
          ultimaAulaOuvida = { aula, prog };
        }
      }
    }

    const pct = total > 0 ? Math.round((concluidas / total) * 100) : 0;
    const tempoMinutos = Math.round(tempoTotalOuvidoSegundos / 60);

    return {
      total,
      concluidas,
      pct,
      tempoMinutos,
      ultimaAulaOuvida,
    };
  }, [todasAulasDaArea, mapaProgresso]);

  const contagemStatus = useMemo(() => {
    let concluidas = 0;
    let andamento = 0;
    let pendentes = 0;
    for (const a of aulasDoCapitulo) {
      const prog = mapaProgresso[a.id];
      if (prog?.concluida) concluidas++;
      else if ((prog?.pct ?? 0) > 0) andamento++;
      else pendentes++;
    }
    return { todas: aulasDoCapitulo.length, concluidas, andamento, pendentes };
  }, [aulasDoCapitulo, mapaProgresso]);

  const aulasFiltradas = useMemo(() => {
    if (filtroStatus === "todas") return aulasDoCapitulo;
    return aulasDoCapitulo.filter((a) => {
      const prog = mapaProgresso[a.id];
      const concluida = prog?.concluida ?? false;
      const pct = prog?.pct ?? 0;
      if (filtroStatus === "concluidas") return concluida;
      if (filtroStatus === "andamento") return !concluida && pct > 0;
      if (filtroStatus === "pendentes") return !concluida && pct === 0;
      return true;
    });
  }, [aulasDoCapitulo, filtroStatus, mapaProgresso]);

  const navegarCapitulo = useCallback(
    (dir: -1 | 1) => {
      if (capituloIdx < 0) return;
      const novoIdx = capituloIdx + dir;
      if (novoIdx >= 0 && novoIdx < listaCapitulosAtiva.length) {
        handleSelecionarCapitulo(listaCapitulosAtiva[novoIdx][0]);
        resetGlobalScroll();
        requestAnimationFrame(() => {
          resetGlobalScroll();
        });
      }
    },
    [capituloIdx, handleSelecionarCapitulo, listaCapitulosAtiva],
  );

  // Se estiver visualizando a área específica (ex: ECA ou Direito Constitucional)
  if (areaAtual) {
    if (temasDaArea.length === 0) {
      return (
        <div className="mx-auto w-full max-w-350 px-4 space-y-6 mt-4 lg:px-10 2xl:max-w-[1600px]">
          <p className="py-16 text-center text-sm text-muted-foreground bg-white/2 border border-white/5 rounded-2xl">
            Aulas em breve nesta área.
          </p>
        </div>
      );
    }

    return (
      <div className="relative mx-auto w-full max-w-350 px-4 space-y-3.5 sm:space-y-4 mt-1 sm:mt-2 lg:px-10 2xl:max-w-[1600px] pb-24">
        {/* Header fixo da página da matéria quando estiver na lista de capítulos (sem o painel/hero) */}
        {capituloSelecionado === null && (
          <div className="sticky top-0 z-20 bg-[#0D0D0D]/95 backdrop-blur-md border-b border-white/10 shadow-sm pb-3 -mx-4 px-4 sm:-mx-10 sm:px-10">
            <PageHeader
              title={areaAtual.startsWith("Direito") ? areaAtual : `Direito ${areaAtual}`}
              subtitle={`${metricasArea.total} aulas disponíveis`}
              onBack={() => {
                haptic.light();
                resetGlobalScroll();
                navigate("/audioaulas");
              }}
              className="border-b-0 pb-1"
            />
          </div>
        )}

        {/* Imagem Majestosa da Deusa Têmis Vazada no Fundo Central da Trilha (Apenas no Hub) */}
        {capituloSelecionado === null && (
          <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden z-0 select-none">
            <img
              src="/images/gamificacao/deusa_temis_vazada.webp"
              alt=""
              aria-hidden="true"
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="w-[320px] sm:w-[440px] md:w-[500px] max-w-[88vw] h-auto object-contain opacity-20 filter drop-shadow-[0_0_55px_rgba(234,179,8,0.28)] pointer-events-none"
              style={{
                maskImage:
                  "linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)",
              }}
            />
          </div>
        )}

        <div className="relative z-10 space-y-3 sm:space-y-4">
          {/* Painel Compacto de Produtividade da Disciplina (exibido apenas na lista de capítulos) */}
          {capituloSelecionado === null && metricasArea.total > 0 && (
            <div className="rounded-xl bg-white/4 border border-white/10 px-3 py-2.5 sm:px-4 sm:py-3 backdrop-blur-md shadow-md">
              <div className="flex items-center justify-between gap-2.5">
                {/* Indicador de progresso com ponto neon e contagem */}
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className="w-2 h-2 rounded-full shrink-0 animate-pulse"
                    style={{ backgroundColor: palette.primary }}
                  />
                  <span className="font-bold text-white text-[11px] sm:text-xs font-sans truncate">
                    {metricasArea.concluidas} de {metricasArea.total} aulas ouvidas
                  </span>
                  <span className="text-[10px] sm:text-[11px] text-zinc-400 font-medium shrink-0">
                    • {metricasArea.tempoMinutos > 0 ? `${metricasArea.tempoMinutos} min` : "0 min"}
                  </span>
                </div>

                {/* Badge de porcentagem + Botão Continuar se houver */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <span
                    className="text-[10px] sm:text-[11px] font-extrabold px-1.5 py-0.5 rounded-md border"
                    style={{
                      backgroundColor: `${palette.primary}15`,
                      borderColor: `${palette.primary}30`,
                      color: palette.primary,
                    }}
                  >
                    {metricasArea.pct}%
                  </span>

                  {metricasArea.ultimaAulaOuvida && (
                    <button
                      onClick={() => {
                        haptic.impact("medium");
                        handleTocarAula(metricasArea.ultimaAulaOuvida!.aula);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-primary text-primary-foreground font-bold text-[10px] sm:text-[11px] shadow-sm hover:scale-105 active:scale-95 transition-all"
                      title="Continuar última aula ouvida nesta disciplina"
                    >
                      <Play className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-current ml-0.5" />
                      <span>Continuar</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Barra de progresso fina */}
              <div className="w-full bg-black/40 h-1 sm:h-1.5 rounded-full overflow-hidden border border-white/10 mt-1.5">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${metricasArea.pct}%`,
                    background: `linear-gradient(90deg, ${palette.primary}, #10b981)`,
                    boxShadow: `0 0 6px ${palette.primary}60`,
                  }}
                />
              </div>
            </div>
          )}

          <AnimatePresence mode="wait">
            {capituloSelecionado === null ? (
              /* ════════════ VISTA 1: LISTA DE CAPÍTULOS ════════════ */
              <motion.div
                key="vista-capitulos"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                {/* Menu de Transição: Matérias e Peças Práticas */}
                {temPecasPraticas && (
                  <div className="flex items-center justify-start pb-1">
                    <div className="inline-flex p-1.5 rounded-2xl bg-white/4 border border-white/10 backdrop-blur-md shadow-xl shadow-black/40 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          haptic.selection();
                          setSubAba("materias");
                        }}
                        className={`relative px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 flex items-center gap-2 select-none active:scale-95 ${
                          subAbaEfetiva === "materias"
                            ? "text-white shadow-md"
                            : "text-zinc-400 hover:text-zinc-200 hover:bg-white/3"
                        }`}
                      >
                        {subAbaEfetiva === "materias" && (
                          <motion.div
                            layoutId="audioaulas-subaba-indicator"
                            className="absolute inset-0 rounded-xl bg-linear-to-r from-red-600 to-rose-600 shadow-lg shadow-rose-900/40"
                            transition={{ type: "spring", stiffness: 450, damping: 32 }}
                          />
                        )}
                        <span className="relative z-10 flex items-center gap-2">
                          <BookOpen className="w-4 h-4 shrink-0" />
                          <span>Matérias</span>
                          <span
                            className={`text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-black ${
                              subAbaEfetiva === "materias"
                                ? "bg-black/30 text-white"
                                : "bg-white/10 text-zinc-400"
                            }`}
                          >
                            {materias.length}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          haptic.selection();
                          setSubAba("pecas");
                        }}
                        className={`relative px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 flex items-center gap-2 select-none active:scale-95 ${
                          subAbaEfetiva === "pecas"
                            ? "text-white shadow-md"
                            : "text-zinc-400 hover:text-zinc-200 hover:bg-white/3"
                        }`}
                      >
                        {subAbaEfetiva === "pecas" && (
                          <motion.div
                            layoutId="audioaulas-subaba-indicator"
                            className="absolute inset-0 rounded-xl bg-linear-to-r from-red-600 to-rose-600 shadow-lg shadow-rose-900/40"
                            transition={{ type: "spring", stiffness: 450, damping: 32 }}
                          />
                        )}
                        <span className="relative z-10 flex items-center gap-2">
                          <FileText className="w-4 h-4 shrink-0" />
                          <span>Peças Práticas</span>
                          <span
                            className={`text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-black ${
                              subAbaEfetiva === "pecas"
                                ? "bg-black/30 text-white"
                                : "bg-white/10 text-zinc-400"
                            }`}
                          >
                            {pecasPraticas.length}
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="mb-3 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="font-display text-foreground text-[17px] sm:text-[18px] font-bold flex items-center gap-2 uppercase tracking-widest">
                      <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-[#ffa285] to-[#ff6b4a] shadow-[0_0_10px_rgba(255,107,74,0.65)] shrink-0" />
                      <span className="break-words">
                        {modoVisualizacao === "recentes"
                          ? "Aulas Recentes"
                          : subAbaEfetiva === "pecas"
                            ? "Peças Práticas"
                            : "Capítulos & Títulos"}
                      </span>
                    </h3>
                    <p className="font-body text-muted-foreground text-[12px] sm:text-[12.5px] leading-snug ml-3 break-words">
                      {modoVisualizacao === "recentes"
                        ? `Aulas que você ouviu recentemente em ${areaAtual || "nesta disciplina"}`
                        : subAbaEfetiva === "pecas"
                          ? `${pecasPraticas.length} ${pecasPraticas.length === 1 ? "peça prática catalogada com aulas narradas" : "peças práticas catalogadas com aulas narradas"} (${totalAulasPecas} aulas)`
                          : `${materias.length} ${materias.length === 1 ? "capítulo catalogado com aulas narradas" : "capítulos catalogados com aulas narradas"} (${totalAulasMaterias} aulas)`}
                    </p>
                  </div>

                  {/* Alternador de Modo de Visualização: Trilha vs Grade vs Recentes */}
                  <div className="inline-flex items-center p-1 rounded-xl bg-white/5 border border-white/10 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        haptic.selection();
                        setModoVisualizacao("trilha");
                      }}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition",
                        modoVisualizacao === "trilha"
                          ? "bg-gradient-to-r from-[#ff6b4a] to-[#ffa285] text-white shadow-sm shadow-[#ff6b4a]/30"
                          : "text-zinc-400 hover:text-white",
                      )}
                      title="Visualizar em Trilha Serpenteante"
                    >
                      <Route className="w-3.5 h-3.5" />
                      <span>Trilha</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        haptic.selection();
                        setModoVisualizacao("lista");
                      }}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition",
                        modoVisualizacao === "lista"
                          ? "bg-gradient-to-r from-[#ff6b4a] to-[#ffa285] text-white shadow-sm shadow-[#ff6b4a]/30"
                          : "text-zinc-400 hover:text-white",
                      )}
                      title="Visualizar em Grade Tradicional"
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>Grade</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        haptic.selection();
                        setModoVisualizacao("recentes");
                      }}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition",
                        modoVisualizacao === "recentes"
                          ? "bg-gradient-to-r from-[#ff6b4a] to-[#ffa285] text-white shadow-sm shadow-[#ff6b4a]/30"
                          : "text-zinc-400 hover:text-white",
                      )}
                      title="Visualizar Aulas Ouvidas Recentemente"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Recentes</span>
                    </button>
                  </div>
                </div>

                {/* Conteúdo: Trilha em Zigue-Zague, Grade de Capítulos ou Recentes */}
                {modoVisualizacao === "trilha" ? (
                  <TrilhaZigueZagueCapitulos
                    capitulos={listaCapitulosAtiva}
                    atualId={atualId}
                    coverUrl={coverUrl}
                    palette={palette}
                    subAbaEfetiva={subAbaEfetiva}
                    onSelectCapitulo={handleSelecionarCapitulo}
                    mapaProgresso={mapaProgresso}
                  />
                ) : modoVisualizacao === "lista" ? (
                  /* Grid de Capítulos Tradicional com Métricas e Barras de Progresso */
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                    {listaCapitulosAtiva.map(([tema, lista], i) => {
                      const contemAulaTocando = lista.some((a) => a.id === atualId);
                      const { tituloLimpo, faixaArtigos } = decomporTituloCapitulo(tema);
                      const aulasConcluidas = lista.filter((a) => mapaProgresso[a.id]?.concluida).length;
                      const totalCapAulas = lista.length;
                      const pctCapitulo =
                        totalCapAulas > 0 ? Math.round((aulasConcluidas / totalCapAulas) * 100) : 0;

                      return (
                        <motion.button
                          key={tema}
                          whileHover={{ scale: 1.015 }}
                          whileTap={{ scale: 0.985 }}
                          onClick={() => handleSelecionarCapitulo(tema)}
                          className={`group relative flex flex-col justify-between gap-3 p-4 sm:p-4.5 rounded-2xl text-left border transition-all duration-200 ${
                            contemAulaTocando
                              ? "bg-[#181e2b] border-primary/60 shadow-lg shadow-primary/15"
                              : "bg-[#141518] hover:bg-[#181920] border-white/10 hover:border-primary/40"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3 w-full">
                            <div className="flex items-start gap-3.5 min-w-0 flex-1">
                              <span
                                className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-sm font-bold shadow-md ${
                                  contemAulaTocando
                                    ? "bg-primary text-primary-foreground"
                                    : pctCapitulo === 100
                                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                                    : "bg-white/5 text-zinc-300 border border-white/10 group-hover:bg-primary group-hover:text-primary-foreground transition-colors"
                                }`}
                              >
                                {pctCapitulo === 100 ? (
                                  <Check className="w-5 h-5 text-emerald-400" strokeWidth={2.5} />
                                ) : (
                                  i + 1
                                )}
                              </span>

                              <div className="min-w-0 flex-1">
                                <p className="text-sm sm:text-[15px] font-sans! font-medium text-white leading-snug wrap-break-word group-hover:text-primary transition-colors tracking-normal normal-case">
                                  {tituloLimpo}
                                </p>
                                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                  {subAbaEfetiva === "pecas" && (
                                    <span className="inline-flex items-center text-[10px] font-bold text-rose-300 bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 rounded-md">
                                      Peça Prática
                                    </span>
                                  )}
                                  {faixaArtigos && (
                                    <span className="inline-flex items-center text-[11px] font-semibold text-zinc-300 bg-white/5 px-2 py-0.5 rounded-md border border-white/10">
                                      {faixaArtigos}
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-400">
                                    <Headphones className="w-3 h-3 text-primary" />
                                    {lista.length} {lista.length === 1 ? "aula" : "aulas"}
                                  </span>

                                  {/* Métrica de Progresso */}
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border",
                                      pctCapitulo === 100
                                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                        : pctCapitulo > 0
                                        ? "bg-amber-500/15 text-amber-300 border-amber-400/30"
                                        : "bg-white/5 text-zinc-400 border-white/10",
                                    )}
                                  >
                                    {aulasConcluidas}/{totalCapAulas} ouvidas ({pctCapitulo}%)
                                  </span>

                                  {contemAulaTocando && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-primary px-2 py-0.5 rounded-full bg-primary/20 border border-primary/30 animate-pulse">
                                      <Sparkles className="w-2.5 h-2.5" /> Tocando agora
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <span className="w-8 h-8 shrink-0 rounded-full bg-white/5 group-hover:bg-primary group-hover:text-primary-foreground flex items-center justify-center text-zinc-400 transition-colors">
                              <ChevronRight className="w-4 h-4" />
                            </span>
                          </div>

                          {/* Barra de Progresso do Capítulo */}
                          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mt-1 relative">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all duration-500",
                                pctCapitulo === 100
                                  ? "bg-linear-to-r from-emerald-500 to-teal-400"
                                  : "bg-linear-to-r from-primary to-amber-400",
                              )}
                              style={{ width: `${Math.max(pctCapitulo > 0 ? 6 : 0, pctCapitulo)}%` }}
                            />
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                ) : (
                  /* ── VISTA DE AULAS RECENTES ── */
                  <div className="space-y-3">
                    {aulasRecentes.length === 0 ? (
                      <div className="py-14 px-6 text-center rounded-2xl bg-white/3 border border-white/10 flex flex-col items-center justify-center space-y-3 shadow-lg">
                        <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400 shadow-inner">
                          <Clock className="w-7 h-7 text-primary/80" />
                        </div>
                        <h4 className="text-zinc-100 font-sans font-normal text-base">
                          Nenhuma aula ouvida recentemente nesta disciplina
                        </h4>
                        <p className="text-zinc-400 text-xs sm:text-sm max-w-md leading-relaxed">
                          Conforme você reproduzir ou concluir aulas em {areaAtual}, elas serão
                          salvas automaticamente aqui para você retomar rapidamente de onde parou.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            haptic.selection();
                            setModoVisualizacao("trilha");
                          }}
                          className="mt-2 px-4 py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:brightness-110 transition shadow-md shadow-primary/20"
                        >
                          Explorar Aulas na Trilha
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-xs text-zinc-400 font-medium">
                            {aulasRecentes.length}{" "}
                            {aulasRecentes.length === 1
                              ? "aula ouvida recentemente"
                              : "aulas ouvidas recentemente"}
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            Ordenadas pelas mais recentes
                          </span>
                        </div>
                        <div className="bg-white/2 border border-white/5 rounded-2xl p-2 sm:p-3 divide-y divide-white/6">
                          {aulasRecentes.map((a) => {
                            const prog = mapaProgresso[a.id];
                            return (
                              <LinhaAula
                                key={a.id}
                                a={a}
                                atualId={atualId}
                                tocando={tocando}
                                favoritos={favoritos}
                                concluida={prog?.concluida}
                                pct={prog?.pct}
                                alternarFavorito={alternarFavorito}
                                handleTocarAula={handleTocarAula}
                                isLocked={false}
                                onOpenGate={() => setShowPremiumGate(true)}
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            ) : (
              /* ════════════ VISTA 2: AULAS DO CAPÍTULO SELECIONADO (ESTILO RESUMOS JURÍDICOS) ════════════ */
              <motion.div
                key="vista-aulas-resumos"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                {/* Header Sticky idêntico aos Resumos Jurídicos */}
                <div className="sticky top-0 z-20 bg-[#0D0D0D]/95 backdrop-blur-md border-b border-white/10 shadow-sm pb-3 -mx-4 px-4 sm:-mx-10 sm:px-10">
                  <PageHeader
                    title={
                      capituloSelecionado
                        ? decomporTituloCapitulo(capituloSelecionado).tituloLimpo || capituloSelecionado
                        : ""
                    }
                    subtitle={areaAtual?.replace(/^DIREITO\s+(DO\s+|DA\s+|DE\s+)?/i, "") || "Audioaulas"}
                    onBack={() => {
                      haptic.light();
                      resetGlobalScroll();
                      setCapituloSelecionado(null);
                      requestAnimationFrame(() => {
                        resetGlobalScroll();
                      });
                    }}
                    className="border-b-0 pb-1"
                  />

                  <div className="max-w-5xl mx-auto px-1 sm:px-4 mt-2 space-y-3">
                    {/* Barra de Pesquisa */}
                    <div className="relative flex items-center group">
                      <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-primary transition-colors" />
                      <Input
                        value={buscaAula}
                        onChange={(e) => setBuscaAula(e.target.value)}
                        placeholder={placeholderAula}
                        className="pl-12 pr-12 h-14 rounded-2xl bg-[#141518] border border-white/10 focus:border-primary/50 text-[15px] font-medium text-white placeholder:text-zinc-400 shadow-sm transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          haptic.selection();
                          toast.info("Em breve: Pesquisa por Voz");
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/10 active:opacity-70 transition-all text-white/70 hover:text-white"
                        title="Pesquisar por voz"
                      >
                        <Mic className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Abas 3D de Pastas: CRONOLÓGICA | ALFABÉTICA | FAVORITOS */}
                    <div className="flex w-full relative px-1 sm:px-2 h-11 sm:h-12 mt-3 items-end">
                      {([
                        { id: "crono", label: "Cronológica" },
                        { id: "alpha", label: "Alfabética" },
                        { id: "fav", label: "Favoritos" },
                      ] as const).map((o, index) => {
                        const ativo = ordemAulas === o.id;
                        const zIndex = ativo ? 30 : 20 - index;
                        return (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => {
                              haptic.selection();
                              setOrdemAulas(o.id);
                            }}
                            className={cn(
                              "relative flex-1 flex justify-center items-center rounded-t-2xl transition-all duration-300 ease-out border-x border-t border-white/5 font-bold text-[9px] sm:text-[10px] uppercase tracking-wider",
                              ativo
                                ? "h-full bg-[#1A1A1A] text-white shadow-[0_-8px_20px_rgba(0,0,0,0.5)]"
                                : "h-[75%] bg-[#0A0A0A] text-muted-foreground hover:bg-[#121212] shadow-[inset_0_-4px_10px_rgba(0,0,0,0.8)] hover:text-white",
                            )}
                            style={{
                              zIndex,
                              marginLeft: index > 0 ? "-12px" : "0",
                            }}
                          >
                            <div className="absolute inset-0 rounded-t-2xl overflow-hidden pointer-events-none">
                              {ativo && (
                                <div className="absolute inset-0 bg-gradient-to-t from-transparent via-white/5 to-white/10 opacity-50" />
                              )}
                            </div>
                            <span
                              className={cn(
                                "relative z-10 transition-transform duration-300",
                                ativo ? "scale-105" : "scale-100",
                              )}
                              style={{ color: ativo ? palette.primary : undefined }}
                            >
                              {o.label}
                            </span>
                            {ativo && (
                              <motion.div
                                layoutId="activeFolderTabAudioaulas"
                                className="absolute inset-0 rounded-t-2xl border-x border-t pointer-events-none"
                                style={{
                                  borderColor: `${palette.primary}80`,
                                  boxShadow: `inset 0 2px 10px ${palette.primary}26`,
                                }}
                                initial={false}
                                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div
                      className="w-full h-px bg-[#1A1A1A] relative z-20"
                      style={{ boxShadow: `0 -1px 0 ${palette.primary}4D` }}
                    />
                  </div>
                </div>

                {/* Conteúdo: Lista de Aulas 100% Sólida e Responsiva */}
                <div className="max-w-5xl mx-auto px-1 sm:px-4 pt-2">
                  {/* Card Resumo de Métricas e Progresso do Capítulo */}
                  {!isShimmering && contagemStatus.todas > 0 && (
                    <div className="mb-4 sm:mb-5 p-3.5 sm:p-4.5 rounded-2xl bg-[#141518] border border-white/10 shadow-lg space-y-3">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-white/15 shadow-inner"
                            style={{ backgroundColor: `${palette.primary}20` }}
                          >
                            <Headphones className="w-5 h-5" style={{ color: palette.primary }} />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
                              Progresso do Capítulo
                            </h4>
                            <p className="text-xs text-zinc-400 mt-0.5">
                              {contagemStatus.concluidas} de {contagemStatus.todas}{" "}
                              {contagemStatus.todas === 1 ? "aula ouvida" : "aulas ouvidas"}
                              {contagemStatus.andamento > 0 && ` • ${contagemStatus.andamento} em andamento`}
                            </p>
                          </div>
                        </div>

                        {/* Badge de Porcentagem do Capítulo */}
                        <div className="flex items-center gap-2 shrink-0">
                          {(() => {
                            const pctCap =
                              contagemStatus.todas > 0
                                ? Math.round((contagemStatus.concluidas / contagemStatus.todas) * 100)
                                : 0;
                            return (
                              <span
                                className={cn(
                                  "px-2.5 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-black font-mono border",
                                  pctCap === 100
                                    ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                                    : pctCap > 0
                                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                                    : "bg-[#1c1d22] text-zinc-400 border-white/10",
                                )}
                              >
                                {pctCap}% CONCLUÍDO
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Barra de Progresso do Capítulo */}
                      {(() => {
                        const pctCap =
                          contagemStatus.todas > 0
                            ? Math.round((contagemStatus.concluidas / contagemStatus.todas) * 100)
                            : 0;
                        return (
                          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden relative">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all duration-500",
                                pctCap === 100
                                  ? "bg-linear-to-r from-emerald-500 to-teal-400"
                                  : "bg-linear-to-r from-primary to-amber-400",
                              )}
                              style={{
                                width: `${Math.max(pctCap > 0 ? 5 : 0, pctCap)}%`,
                                boxShadow: pctCap > 0 ? `0 0 10px ${palette.primary}80` : undefined,
                              }}
                            />
                          </div>
                        );
                      })()}

                      {/* Chips de Filtro Rápido por Status de Escuta */}
                      <div className="flex items-center gap-1.5 sm:gap-2 pt-0.5 flex-wrap">
                        <span className="text-[11px] font-semibold text-zinc-400 mr-1 hidden xs:inline">
                          Filtrar:
                        </span>
                        {([
                          { id: "todas", label: `Todas (${contagemStatus.todas})` },
                          { id: "concluidas", label: `Ouvidas (${contagemStatus.concluidas})` },
                          { id: "andamento", label: `Em andamento (${contagemStatus.andamento})` },
                          { id: "pendentes", label: `Pendentes (${contagemStatus.pendentes})` },
                        ] as const).map((chip) => {
                          const ativo = filtroStatus === chip.id;
                          return (
                            <button
                              key={chip.id}
                              type="button"
                              onClick={() => {
                                haptic.selection();
                                setFiltroStatus(chip.id);
                              }}
                              className={cn(
                                "px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border active:scale-95",
                                ativo
                                  ? "bg-primary text-white border-primary shadow-sm shadow-primary/20"
                                  : "bg-[#1c1d22] text-zinc-400 border-white/10 hover:bg-white/10 hover:text-white",
                              )}
                            >
                              {chip.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {isShimmering ? (
                    <div className="space-y-3">
                      {[1, 2, 3, 4, 5].map((idx) => (
                        <div
                          key={idx}
                          className="w-full flex items-center gap-3.5 p-3.5 sm:p-4 rounded-2xl bg-[#141518] border border-white/10 animate-pulse"
                        >
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/10 shrink-0" />
                          <div className="flex-1 space-y-2 min-w-0">
                            <div className="h-4 bg-white/10 rounded w-3/4" />
                            <div className="h-3 bg-white/5 rounded w-1/4" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : aulasProcessadas.length === 0 ? (
                    <div className="text-center py-20 text-muted-foreground flex flex-col items-center">
                      <Headphones className="w-10 h-10 opacity-20 mb-3" />
                      <p className="font-semibold text-lg mb-2">
                        {ordemAulas === "fav" ? "Nenhuma aula favoritada neste tema" : "Nenhuma aula encontrada"}
                      </p>
                      {buscaAula && (
                        <button
                          type="button"
                          onClick={() => {
                            haptic.selection();
                            setBuscaAula("");
                          }}
                          className="mt-3 px-6 py-2.5 rounded-xl text-white font-bold text-sm active:opacity-70 transition-all shadow-md"
                          style={{
                            backgroundColor: palette.primary,
                            boxShadow: `0 4px 14px ${palette.primary}4D`,
                          }}
                        >
                          Limpar Pesquisa
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="relative py-3 sm:py-5 w-full min-w-0 max-w-full overflow-hidden">
                      <div className="relative space-y-3 sm:space-y-3.5 pb-12 z-[2]">
                        <AnimatePresence mode="popLayout">
                          {aulasProcessadas.map((a, i) => {
                            const idxNoCapitulo = aulasDoCapitulo.findIndex((item) => item.id === a.id);
                            const numero = String(
                              ordemAulas === "crono"
                                ? i + 1
                                : idxNoCapitulo + 1,
                            ).padStart(2, "0");
                            const isLocked = !isPremium && (capituloIdx > 0 || isItemLockedByIndex(idxNoCapitulo >= 0 ? idxNoCapitulo : i, 2, isPremium));
                            const isFav = favoritos.has(audioIdOf(a));
                            const isTocando = atualId === a.id && tocando;
                            const prog = mapaProgresso[a.id];
                            const concluida = prog?.concluida ?? false;
                            const duracaoTotal =
                              isTocando && durPlayer > 0 ? durPlayer : (prog?.duracao ?? 0);
                            const tempoOuvido = isTocando ? tempoPlayer : (prog?.tempo ?? 0);
                            const pct =
                              isTocando && duracaoTotal > 0
                                ? Math.min(100, Math.round((tempoOuvido / duracaoTotal) * 100))
                                : (prog?.pct ?? 0);

                            return (
                              <motion.div
                                layout
                                key={a.id}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                transition={{ duration: 0.18 }}
                                className="w-full"
                              >
                                {/* Card da Aula 100% Sólido e Responsivo */}
                                <div
                                  className={cn(
                                    "relative w-full overflow-hidden flex flex-col justify-between p-3.5 sm:p-4 rounded-2xl border transition-all text-left group shadow-md select-none",
                                    isTocando
                                      ? "border-primary/80 bg-[#161b26] shadow-primary/10"
                                      : isFav
                                      ? "bg-[#18151b] shadow-sm border-rose-500/40"
                                      : concluida
                                      ? "border-emerald-500/40 bg-[#121915] hover:bg-[#142018]"
                                      : "border-white/10 bg-[#141518] hover:bg-[#191a20]",
                                  )}
                                  style={{
                                    borderColor: isTocando
                                      ? palette.primary
                                      : isFav
                                      ? `${palette.primary}99`
                                      : undefined,
                                  }}
                                >
                                  {/* Indicador de reprodução ativo */}
                                  {isTocando && (
                                    <div
                                      className="absolute inset-y-0 left-0 w-1"
                                      style={{
                                        background: `linear-gradient(to bottom, ${palette.primary}, transparent)`,
                                      }}
                                    />
                                  )}

                                  {/* Linha Principal de Conteúdo */}
                                  <div
                                    className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0 cursor-pointer active:scale-[0.99] transition-transform"
                                    onClick={() => {
                                      if (isLocked) {
                                        haptic.impact("medium");
                                        setShowPremiumGate(true);
                                        return;
                                      }
                                      haptic.selection();
                                      handleTocarAula(a);
                                    }}
                                  >
                                    {/* Badge Numerado / Ícone de Status da Aula */}
                                    <div
                                      className={cn(
                                        "w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 border transition-all shadow-sm",
                                        isLocked
                                          ? "bg-amber-500/10 border-amber-400/35 text-amber-400"
                                          : isTocando
                                          ? "bg-primary/20 border-primary text-primary"
                                          : concluida
                                          ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400"
                                          : isFav
                                          ? "bg-rose-500/15 border-rose-500/40 text-rose-300"
                                          : "bg-[#1c1d22] border-white/10 text-zinc-300 group-hover:text-white group-hover:border-white/20",
                                      )}
                                    >
                                      {isLocked ? (
                                        <Crown className="w-4 h-4 text-amber-400 fill-amber-400/25" />
                                      ) : isTocando ? (
                                        <EqualizadorAnimado cor={palette.primary} />
                                      ) : concluida ? (
                                        <Check className="w-5 h-5 text-emerald-400" strokeWidth={2.5} />
                                      ) : (
                                        <span className="font-mono font-bold text-xs sm:text-sm tracking-tight">{numero}</span>
                                      )}
                                    </div>

                                    {/* Informações da Aula (Título e Métricas com largura máxima) */}
                                    <div className="min-w-0 flex-1 flex flex-col justify-center">
                                      <h3
                                        className={cn(
                                          "text-sm sm:text-base font-medium font-sans wrap-break-word leading-snug line-clamp-2 transition-colors",
                                          isTocando ? "text-primary font-bold" : "text-zinc-100 group-hover:text-white",
                                        )}
                                      >
                                        {formatarTituloAula(a.titulo) || a.titulo}
                                      </h3>

                                      {/* Linha de Métricas da Aula */}
                                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                        {concluida ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 shrink-0">
                                            <Check className="w-2.5 h-2.5" strokeWidth={3} />
                                            OUVIDA
                                          </span>
                                        ) : isTocando ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold text-primary bg-primary/20 border border-primary/40 shrink-0 animate-pulse">
                                            <Sparkles className="w-2.5 h-2.5" />
                                            TOCANDO • {pct}%
                                          </span>
                                        ) : pct > 0 ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold text-amber-300 bg-amber-500/15 border border-amber-400/30 shrink-0">
                                            EM ANDAMENTO • {pct}%
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium text-zinc-400 bg-[#1c1d22] border border-white/10 shrink-0">
                                            NÃO OUVIDA
                                          </span>
                                        )}

                                        {/* Tempo Ouvido / Duração Total */}
                                        <span className="text-[11px] font-mono text-zinc-400 flex items-center gap-1">
                                          <Clock className="w-3 h-3 text-zinc-500" />
                                          {duracaoTotal > 0 ? (
                                            concluida ? (
                                              formatarTempoSegundos(duracaoTotal)
                                            ) : (
                                              `${formatarTempoSegundos(tempoOuvido)} / ${formatarTempoSegundos(duracaoTotal)}`
                                            )
                                          ) : (
                                            "Áudio disponível"
                                          )}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Ações: Marcar Concluída + Favorito (Sem o Chevron) */}
                                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                      {/* Botão de Marcar/Desmarcar como Concluída */}
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          haptic.selection();
                                          alternarConcluida(a.id);
                                          if (!concluida) {
                                            toast.success("Aula marcada como ouvida! 🎉");
                                          } else {
                                            toast.info("Progresso da aula reiniciado.");
                                          }
                                        }}
                                        className={cn(
                                          "w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center transition-all active:scale-90",
                                          concluida
                                            ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/30"
                                            : "bg-[#1c1d22] border-white/10 text-zinc-400 hover:text-white hover:bg-white/10",
                                        )}
                                        title={concluida ? "Marcar como não ouvida" : "Marcar como ouvida"}
                                        aria-label={concluida ? "Marcar como não ouvida" : "Marcar como ouvida"}
                                      >
                                        <CheckCircle2 className="w-4 h-4" />
                                      </button>

                                      {/* Favorito */}
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          haptic.selection();
                                          alternarFavorito(a);
                                        }}
                                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-white/10 bg-[#1c1d22] flex items-center justify-center hover:bg-white/10 active:scale-90 transition-all"
                                        title={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
                                        aria-label={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
                                      >
                                        {isFav ? (
                                          <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                                        ) : (
                                          <Heart className="w-4 h-4 text-zinc-400 hover:text-white" />
                                        )}
                                      </button>
                                    </div>
                                  </div>

                                  {/* Barra de Progresso Individual da Aula (Integrada na base do Card) */}
                                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mt-2.5 relative">
                                    <div
                                      className={cn(
                                        "h-full rounded-full transition-all duration-300",
                                        concluida
                                          ? "bg-linear-to-r from-emerald-500 to-teal-400"
                                          : isTocando
                                          ? "bg-linear-to-r from-primary via-amber-400 to-primary animate-pulse"
                                          : pct > 0
                                          ? "bg-linear-to-r from-primary to-amber-400"
                                          : "bg-transparent",
                                      )}
                                      style={{
                                        width: `${concluida ? 100 : Math.max(pct > 0 ? 5 : 0, pct)}%`,
                                        boxShadow:
                                          concluida
                                            ? "0 0 8px rgba(16, 185, 129, 0.5)"
                                            : isTocando || pct > 0
                                            ? `0 0 8px ${palette.primary}80`
                                            : undefined,
                                      }}
                                    />
                                  </div>
                                </div>
                              </motion.div>
                            );
                          })}
                        </AnimatePresence>
                      </div>

                      {/* Navegação entre Capítulos no Rodapé */}
                      <div className="flex items-center justify-between gap-3 pt-6 max-w-3xl lg:max-w-4xl mx-auto">
                        <button
                          disabled={capituloIdx <= 0}
                          onClick={() => navegarCapitulo(-1)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/5 border border-white/10 text-zinc-300 hover:text-white hover:bg-white/10 transition disabled:opacity-30 disabled:pointer-events-none active:scale-95"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>{subAbaEfetiva === "pecas" ? "Peça Anterior" : "Capítulo Anterior"}</span>
                        </button>

                        <button
                          disabled={capituloIdx >= listaCapitulosAtiva.length - 1}
                          onClick={() => navegarCapitulo(1)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/5 border border-white/10 text-zinc-300 hover:text-white hover:bg-white/10 transition disabled:opacity-30 disabled:pointer-events-none active:scale-95"
                        >
                          <span>{subAbaEfetiva === "pecas" ? "Próxima Peça" : "Próximo Capítulo"}</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <FreemiumUpgradeSheet
          open={showPremiumGate}
          onClose={() => setShowPremiumGate(false)}
          title="Audioaulas Exclusivas Prime"
          description="No plano gratuito você tem acesso às 2 primeiras audioaulas. Assine o Direito Prime para liberar todo o catálogo de áudio."
          limitHint="2 audioaulas liberadas no plano gratuito"
        />
      </div>
    );
  }

  // Se for abas extras (favoritas, baixadas, buscar)
  return (
    <div className="mx-auto w-full max-w-350 px-4 space-y-4 mt-4 lg:px-10 2xl:max-w-[1600px] pb-24">
      <h2 className="text-lg font-bold text-white">
        {aba === "favoritas"
          ? "Favoritas"
          : aba === "baixadas"
            ? "Baixadas"
            : "Resultados da Busca"}
      </h2>

      {isAbaShimmering ? (
        <div className="rounded-2xl bg-white/2 border border-white/5 p-3 space-y-2">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="flex items-center gap-3.5 p-3 rounded-xl bg-white/2 border border-white/4 animate-pulse"
            >
              <div className="w-10 h-10 rounded-xl bg-white/10 shrink-0" />
              <div className="flex-1 space-y-2 min-w-0">
                <div className="h-4 bg-white/10 rounded w-3/4" />
                <div className="h-3 bg-white/5 rounded w-1/3" />
              </div>
              <div className="w-8 h-8 rounded-full bg-white/5 shrink-0" />
            </div>
          ))}
        </div>
      ) : listaAba.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground bg-white/2 border border-white/5 rounded-2xl">
          {aba === "favoritas"
            ? "Nenhuma favorita ainda. Toque no coração de uma aula para adicionar."
            : aba === "baixadas"
              ? "Nenhuma aula baixada. Toque no ícone de download para ouvir offline."
              : busca.trim()
                ? "Nada encontrado para sua busca."
                : "Digite o nome de uma aula, tema ou área."}
        </p>
      ) : (
        <motion.div
          className="rounded-2xl bg-white/2 border border-white/5 p-2 divide-y divide-white/6 lg:grid lg:grid-cols-2 lg:divide-y-0 lg:gap-2 2xl:grid-cols-3"
          variants={{
            hidden: { opacity: 0 },
            show: { opacity: 1, transition: { staggerChildren: 0.05, delayChildren: 0.1 } },
          }}
          initial="hidden"
          animate="show"
        >
          {listaAba.map((a, index) => {
            const isLocked = isItemLockedByIndex(index, 2, isPremium);
            const prog = mapaProgresso[a.id];
            return (
              <LinhaAula
                key={a.id}
                a={a}
                atualId={atualId}
                tocando={tocando}
                favoritos={favoritos}
                concluida={prog?.concluida}
                pct={prog?.pct}
                alternarFavorito={alternarFavorito}
                handleTocarAula={handleTocarAula}
                isLocked={isLocked}
                onOpenGate={() => setShowPremiumGate(true)}
              />
            );
          })}
        </motion.div>
      )}

      <FreemiumUpgradeSheet
        open={showPremiumGate}
        onClose={() => setShowPremiumGate(false)}
        title="Audioaulas Exclusivas Prime"
        description="No plano gratuito você tem acesso às 2 primeiras audioaulas. Assine o Direito Prime para liberar todo o catálogo de áudio."
        limitHint="2 audioaulas liberadas no plano gratuito"
      />
    </div>
  );
});
