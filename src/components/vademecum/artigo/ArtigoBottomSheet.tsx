import { useState, useCallback, useRef, useEffect, useMemo, Suspense, Fragment } from "react";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Compass, Layers, ChevronDown, ChevronUp, Mic } from "lucide-react";
import { extractArtigoDispositivos, type ArtigoDispositivoLandmark } from "./artigoTextUtils";
const QuizView = lazyWithRetry(() => import("@/components/estudar/QuizView"));
const JurisprudenciaArtigoView = lazyWithRetry(() => import("@/pages/jurisprudencia/JurisprudenciaArtigo"));
import ArtigoSidePanel from "@/components/vademecum/artigo/ArtigoSidePanel";
import GrifoVoicePanel, {
  type GrifoVoicePanelHandle,
  type VoicePhase,
} from "@/components/vademecum/grifos_ocr/GrifoVoicePanel";
import { useNavigate } from "react-router-dom";
import { getCurrentSessionUser } from "@/lib/authSessionCache";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import useBodyScrollLock from "@/hooks/useBodyScrollLock";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import brasaoImgAsset from "@/assets/brasao-republica.webp";
const brasaoImg = brasaoImgAsset;

import { useIsDesktop } from "@/hooks/use-desktop";
import { useIsMobile } from "@/hooks/use-mobile";
import { useHighlights } from "@/hooks/useHighlights";
import { supabase } from "@/integrations/supabase/client";
import { buildPlanaltoArticleUrl } from "@/services/legislacaoService";
import { LEIS_CATALOG } from "@/data/leisCatalog";

import { useSubscription } from "@/hooks/useSubscription";
import { type PremiumFeatureKey } from "@/components/PremiumGate";

import { toast } from "sonner";
import { requireOnline } from "@/lib/offlineFeatures";
import { useArtigoGrifoMagico } from "./useArtigoGrifoMagico";
import { parseAiSections, type AiSection } from "@/lib/artigoSegments";
import ArtigoIAFullscreen from "@/components/vademecum/artigo/ArtigoIAFullscreen";

import GrifoMagicoLoader from "@/components/vademecum/grifos_ocr/GrifoMagicoLoader";
import {
  prefetchArtigoFuncoesChunks,
  prefetchArtigoFuncoesDados,
} from "@/lib/artigoFuncoesPrefetch";

import { copiarTexto } from "@/lib/nativo/copiar";
import { useArtigoNarracao } from "./useArtigoNarracao";
import {
  toggleArtigoFavorito,
  listNumerosFavoritosByTabela,
  ARTIGOS_FAV_EVENT,
} from "@/lib/artigosFavoritos";
import { haptic } from "@/lib/nativeHaptics";

import {
  type ArtigoBottomSheetProps,
  type VadeMecumFontFamily,
  type VadeMecumLineHeight,
  DEFAULT_VADEMECUM_FONT_SIZE,
  VADEMECUM_FONT_SIZE_KEY,
  VADEMECUM_FONT_FAMILY_KEY,
  VADEMECUM_LINE_HEIGHT_KEY,
  VADEMECUM_BIONIC_READING_KEY,
  VADEMECUM_READING_GUIDE_KEY,
  FONT_FAMILY_CLASSES,
  LINE_HEIGHT_CLASSES,
} from "./artigoConstants";
export type { ModificationInfo } from "./artigoConstants";
import {
  ArtigoTabsNavigation,
  ArtigoTabHistorico,
  ArtigoTabTermos,
  ArtigoHistoricoSheet,
  ArtigoSheetHeader,
  ArtigoBottomBar,
  ArtigoActionMenuSheet,
  ArtigoPraticarModal,
  ArtigoTermosSheet,
  ArtigoOverlays,
  GrifoCommentPrompt,
  ArtigoLineRenderer,
  ArtigoMagicTooltipModal,
  ArtigoGrifoTopBar,
  ArtigoTabExplicacao,
  ArtigoTabExemplo,
  ArtigoDesktopRails,
  useArtigoTextProcessing,
  useArtigoCommentsAndAi,
  NarracaoMenuDrawer,
} from "./chunks";

import { highlightTermos, stripRedacao } from "./artigoTextUtils";
import { fixMojibake, sanitizeArtigo } from "@/lib/mojibake";

import { useArtigoTypography } from "./useArtigoTypography";
import { useArtigoFavorito } from "./useArtigoFavorito";
import { useArtigoSheetsState } from "./useArtigoSheetsState";
import { useArtigoIncisosCollapse } from "./useArtigoIncisosCollapse";

const ArtigoBottomSheet = ({
  artigo: rawArtigo,
  onClose,
  isFavorito: propIsFavorito,
  onToggleFavorito: propOnToggleFavorito,
  showNomenJuris = false,
  tabelaNome: propTabelaNome,
  tabela_nome,
  forceShowRedacao,
  modificationInfo,
  breadcrumb: rawBreadcrumb,
  ...rest
}: ArtigoBottomSheetProps) => {
  const tabelaNome =
    propTabelaNome ||
    tabela_nome ||
    rest.tabela_nome ||
    rest.tabelaNome ||
    ((rawArtigo as unknown as Record<string, unknown>)?.tabela_nome as string | undefined) ||
    ((rawArtigo as unknown as Record<string, unknown>)?.tabela as string | undefined) ||
    rest.leiInfo?.tabela_nome ||
    rest.lei_id ||
    "";
  // Estabiliza a referência de onClose para evitar re-execução de effects
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const artigo = useMemo(() => sanitizeArtigo(rawArtigo), [rawArtigo]);

  // Estado e sincronização autônoma de favorito com Supabase
  const { effectiveIsFavorito, handleToggleFavoritoInternal } = useArtigoFavorito({
    artigo,
    tabelaNome,
    propIsFavorito,
    propOnToggleFavorito,
  });
  const breadcrumb = useMemo(() => {
    if (!rawBreadcrumb) return undefined;
    return {
      parte: rawBreadcrumb.parte ? fixMojibake(rawBreadcrumb.parte) : undefined,
      livro: rawBreadcrumb.livro ? fixMojibake(rawBreadcrumb.livro) : undefined,
      titulo: rawBreadcrumb.titulo ? fixMojibake(rawBreadcrumb.titulo) : undefined,
      tituloDesc: rawBreadcrumb.tituloDesc ? fixMojibake(rawBreadcrumb.tituloDesc) : undefined,
      capitulo: rawBreadcrumb.capitulo ? fixMojibake(rawBreadcrumb.capitulo) : undefined,
      capituloDesc: rawBreadcrumb.capituloDesc
        ? fixMojibake(rawBreadcrumb.capituloDesc)
        : undefined,
      secao: rawBreadcrumb.secao ? fixMojibake(rawBreadcrumb.secao) : undefined,
      subsecao: rawBreadcrumb.subsecao ? fixMojibake(rawBreadcrumb.subsecao) : undefined,
    };
  }, [rawBreadcrumb]);
  const [showRedacao, setShowRedacao] = useState(forceShowRedacao ?? false);

  useEffect(() => {
    if (forceShowRedacao !== undefined) setShowRedacao(forceShowRedacao);
  }, [forceShowRedacao, artigo?.id]);

  // Reset scroll e barra de progresso ao trocar de artigo
  useEffect(() => {
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    if (readingProgressRef.current) readingProgressRef.current.style.transform = "scaleX(0)";
  }, [artigo?.id]);

  // Atalhos de teclado no desktop: ← / → entre artigos
  useEffect(() => {
    if (!artigo || (!rest.onPrevArtigo && !rest.onNextArtigo)) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft" && rest.hasPrev && rest.onPrevArtigo) {
        e.preventDefault();
        rest.onPrevArtigo();
      } else if (e.key === "ArrowRight" && rest.hasNext && rest.onNextArtigo) {
        e.preventDefault();
        rest.onNextArtigo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [artigo, rest.hasPrev, rest.hasNext, rest.onPrevArtigo, rest.onNextArtigo]);

  // Item 2: Scroll lock resiliente para modais aninhados e proteção do fundo
  useBodyScrollLock(Boolean(artigo), "artigo-bottom-sheet");

  // GA4 - Item 1: Protegido contra disparos rápidos e race conditions
  useEffect(() => {
    if (!artigo?.numero) return;
    let cancelado = false;
    const t = setTimeout(() => {
      if (cancelado) return;
      import("@/lib/appEvents")
        .then(({ appEvents }) => {
          if (!cancelado) {
            appEvents.viewArtigo({ tabela: tabelaNome, numero: artigo.numero });
          }
        })
        .catch(() => {});
    }, 150);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [artigo?.id, artigo?.numero, tabelaNome]);

  // Prefetch de jurisprudência
  useEffect(() => {
    if (!artigo?.numero || !tabelaNome) return;
    const t = setTimeout(() => {
      import("@/lib/jurisprudenciaCache")
        .then(({ prefetchJurisprudenciaArtigo }) =>
          prefetchJurisprudenciaArtigo(tabelaNome, artigo.numero),
        )
        .catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [artigo?.id, artigo?.numero, tabelaNome]);

  // Prefetch de funções
  useEffect(() => {
    if (!artigo?.numero) return;
    prefetchArtigoFuncoesChunks();
    let cancelado = false;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (cancelado) return;
        prefetchArtigoFuncoesDados({
          tabela: tabelaNome,
          numero: String(artigo.numero),
          userId: data.user?.id ?? null,
        });
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [artigo?.id, artigo?.numero, tabelaNome]);

  // Itens 01 e 02: Preferências de Tipografia e Leitura persistidas no localStorage
  const {
    fontSize,
    setFontSize,
    fontFamily,
    setFontFamily,
    lineHeight,
    setLineHeight,
    bionicReading,
    setBionicReading,
    readingGuide,
    setReadingGuide,
  } = useArtigoTypography();

  const {
    showLembretesLocal,
    setShowLembretesLocal,
    showGrafo,
    setShowGrafo,
    showQuestoesPanel,
    setShowQuestoesPanel,
    showJurisPanel,
    setShowJurisPanel,
    showBaixarSheet,
    setShowBaixarSheet,
    showAnotacoesSheet,
    setShowAnotacoesSheet,
    showPerguntarSheet,
    setShowPerguntarSheet,
    showPraticarSheet,
    setShowPraticarSheet,
    showVideoaulasListSheet,
    setShowVideoaulasListSheet,
    showVideoaulaSheet,
    setShowVideoaulaSheet,
    showTermosSheet,
    setShowTermosSheet,
    showHistoricoSheet,
    setShowHistoricoSheet,
    showSharePanel,
    setShowSharePanel,
    activeActionMenu,
    setActiveActionMenu,
  } = useArtigoSheetsState({
    artigoNumero: artigo?.numero,
    tabelaNome,
  });

  const [showFontControls, setShowFontControls] = useState(false);
  const [, setShowCommentPanel] = useState(false);
  const [videoaula, setVideoaula] = useState<{
    titulo: string;
    url: string;
    canal: string;
    videoId: string;
    transcricao?: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState("artigo");
  const [iaFull, setIaFull] = useState<{
    mode: "explicacao" | "exemplo";
    sectionId: string | null;
  } | null>(null);
  const [focusedSegment, setFocusedSegment] = useState<string | null>(null);

  const [commentPrompt, setCommentPrompt] = useState<{
    id: string;
    show: boolean;
    mode: "create" | "view";
  } | null>(null);
  const [commentText, setCommentText] = useState("");
  const [commentTags, setCommentTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [tooltipData, setTooltipData] = useState<{ id: string; rect: DOMRect } | null>(null);
  const tooltipTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const readingProgressRef = useRef<HTMLDivElement>(null);
  const sheetContentRef = useRef<HTMLDivElement | null>(null);
  const [sheetNode, setSheetNode] = useState<HTMLDivElement | null>(null);

  const isDesktop = useIsDesktop();
  const isMobile = useIsMobile();
  const navigate = useNavigate();

  const [selectionPill, setSelectionPill] = useState<{ x: number; y: number } | null>(null);
  const narracaoActiveIdxRef = useRef(-1);
  const [showPremiumGate, setShowPremiumGate] = useState(false);
  const [premiumGateDesc, setPremiumGateDesc] = useState<string | undefined>(undefined);
  const [premiumGateFeature, setPremiumGateFeature] = useState<PremiumFeatureKey>("default");

  // Desktop text selection
  useEffect(() => {
    if (!isDesktop || !artigo || activeTab !== "artigo") {
      setSelectionPill(null);
      return;
    }
    let rafId: number | null = null;
    const handler = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
          setSelectionPill(null);
          return;
        }
        const range = sel.getRangeAt(0);
        const container = scrollContainerRef.current;
        if (!container || !container.contains(range.commonAncestorContainer)) {
          setSelectionPill(null);
          return;
        }
        const rect = range.getBoundingClientRect();
        if (!rect.width && !rect.height) {
          setSelectionPill(null);
          return;
        }
        setSelectionPill({ x: rect.left + rect.width / 2, y: rect.top });
      });
    };
    document.addEventListener("selectionchange", handler);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      document.removeEventListener("selectionchange", handler);
    };
  }, [isDesktop, artigo, activeTab]);

  useEffect(() => {
    if (activeActionMenu === "funcoes") {
      import("@/components/vademecum/sheets/LembretesArtigoSheet");
    }
  }, [activeActionMenu]);

  const { isPremium } = useSubscription();

  const openPremiumGate = (feature: PremiumFeatureKey, desc?: string) => {
    setPremiumGateFeature(feature);
    setPremiumGateDesc(desc);
    setShowPremiumGate(true);
  };

  const gateFeature = (
    _featureKey: string,
    gateKey: PremiumFeatureKey,
    _label: string,
    action: () => void,
  ) => {
    if (isPremium) {
      action();
      return;
    }
    openPremiumGate(gateKey);
  };

  const [showGrifoFoto, setShowGrifoFoto] = useState(false);
  const [anotacoesCount, setAnotacoesCount] = useState<number>(0);
  const [anotacoesRefreshTick, setAnotacoesRefreshTick] = useState(0);

  // Realtime Presence removido para poupar cota de conexões e eliminar rate limit no Supabase
  const [onlineCount] = useState(0);

  // Hook de narração
  const {
    narracaoUrl,
    narracaoWordTimings,
    narracaoLoading,
    narracaoStepIdx,
    narracaoPlaying,
    narracaoDuration,
    activeNarracaoWordIndex,
    narracaoAudioRef,
    narracaoProgressFillRef,
    narracaoRingRef,
    narracaoTimeRef,
    narracaoTotalTimeRef,
    narracaoTimingsRef,
    narracaoAdoptedRef,
    handleNarrarButtonPress,
    stopProgressTracking,
    adoptNarracao,
    showNarracaoMenu,
    setShowNarracaoMenu,
    narracaoMenuOptions,
  } = useArtigoNarracao({
    artigo,
    tabelaNome,
    breadcrumb,
    isPremium,
    openPremiumGate,
  });

  const planaltoUrl = useMemo(() => {
    if (!tabelaNome || !artigo?.numero) return null;
    return buildPlanaltoArticleUrl(tabelaNome, artigo.numero);
  }, [tabelaNome, artigo?.numero]);

  // Hook de grifos
  const {
    highlights,
    highlightMode,
    selectedColor,
    containerRef,
    setSelectedColor,
    toggleMode,
    addHighlight,
    addHighlightAtOffsets,
    removeHighlight,
    removeHighlightsByColor,
    updateHighlightComment,
    updateHighlightTags,
    clearAll,
    getLineHighlights,
  } = useHighlights(artigo?.id || null);

  const handleAnotacoesRefresh = useCallback(() => {
    setAnotacoesRefreshTick((t) => t + 1);
  }, []);

  // Hook de grifo mágico
  const {
    magicMode,
    magicHighlights,
    magicLoading,
    magicTooltip,
    setMagicTooltip,
    grifoIaDefaultOn,
    setGrifoIaDefault,
    eraseSheetHighlights,
    handleRemoveGrifosByColor,
    handleClearAllGrifos,
    handleToggleMagic,
    handleRemoveSingleMagicHighlight,
  } = useArtigoGrifoMagico({
    artigo,
    tabelaNome,
    highlights,
    removeHighlightsByColor,
    clearAll,
    onAnotacoesCountChange: setAnotacoesCount,
    onAnotacoesRefresh: handleAnotacoesRefresh,
    activeTab,
  });

  // Item 8: Dessincronização de Grifos Táteis ao Alternar Abas (executado após declaração de setMagicTooltip)
  useEffect(() => {
    if (activeTab !== "artigo") {
      setMagicTooltip(null);
      setTooltipData(null);
      setSelectionPill(null);
      setFocusedSegment(null);
    } else {
      let rafId1: number | null = null;
      let rafId2: number | null = null;
      rafId1 = requestAnimationFrame(() => {
        rafId2 = requestAnimationFrame(() => {
          if (scrollContainerRef.current) {
            void scrollContainerRef.current.scrollTop;
          }
        });
      });
      return () => {
        if (rafId1 !== null) cancelAnimationFrame(rafId1);
        if (rafId2 !== null) cancelAnimationFrame(rafId2);
      };
    }
  }, [activeTab, setMagicTooltip]);

  const [showEraseSheet, setShowEraseSheet] = useState(false);
  const [showVoiceSheet, setShowVoiceSheet] = useState(false);
  const [voiceGrifoActive, setVoiceGrifoActive] = useState(false);
  const [voicePhase, setVoicePhase] = useState<VoicePhase>("idle");
  const voicePanelRef = useRef<GrifoVoicePanelHandle | null>(null);

  useEffect(() => {
    if (voiceGrifoActive && voicePhase === "idle") {
      const t = setTimeout(() => {
        voicePanelRef.current?.start();
      }, 150);
      return () => clearTimeout(t);
    }
  }, [voiceGrifoActive, voicePhase]);

  // Transfere para Activity nativa no Android (apenas na montagem inicial do artigo)
  const nativeTransferredRef = useRef<string | null>(null);
  useEffect(() => {
    if (!artigo?.numero) return;
    // Evita re-transferência quando highlights ou outros deps mudam
    const artigoKey = `${artigo.id}-${artigo.numero}`;
    if (nativeTransferredRef.current === artigoKey) return;
    let cancel = false;

    import("@capacitor/core")
      .then(async ({ Capacitor }) => {
        if (cancel) return;
        if (Capacitor.isNativePlatform()) {
          try {
            const { NativeVadeMecumPlugin } = await import("@/plugins/NativeVadeMecumPlugin");
            await NativeVadeMecumPlugin.openArtigo({
              id: artigo.id,
              numero: String(artigo.numero),
              caput: artigo.caput || "",
              titulo: artigo.titulo || "",
              tabelaNome: tabelaNome || "",
              paragrafos: artigo.paragrafos || [],
              incisos: artigo.incisos || [],
              highlights: [],
              audioUrl: narracaoUrl || "",
              isPremium: Boolean(isPremium),
            });
            onCloseRef.current();
          } catch (e) {
            console.warn("Falha no plugin nativo, executando leitor web de fallback:", e);
            nativeTransferredRef.current = null;
            // ATENÇÃO: NÃO fechamos a sheet aqui para que o usuário possa usar o leitor web
          }
        }
      })
      .catch(() => {});

    return () => {
      cancel = true;
    };
  }, [artigo, narracaoUrl, tabelaNome]);

  useEffect(() => {
    setFocusedSegment(null);
    setIaFull(null);
  }, [artigo?.id]);

  // Contagem de anotações
  useEffect(() => {
    if (!artigo?.numero || !tabelaNome) {
      setAnotacoesCount(0);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const user = await getCurrentSessionUser();
        if (!user) {
          if (!cancelled) setAnotacoesCount(0);
          return;
        }
        const [notesResult, highlightsResult] = await Promise.all([
          supabase
            .from("artigos_anotacoes")
            .select("anotacao, audio_url")
            .eq("user_id", user.id)
            .eq("tabela_codigo", tabelaNome)
            .eq("numero_artigo", artigo.numero),
          supabase
            .from("artigos_grifos")
            .select("highlights")
            .eq("user_id", user.id)
            .eq("tabela_codigo", tabelaNome)
            .eq("numero_artigo", artigo.numero)
            .maybeSingle(),
        ]);
        if (notesResult.error) throw notesResult.error;
        if (highlightsResult.error) throw highlightsResult.error;
        const uniqueNotes = new Set<string>();
        for (const note of notesResult.data || []) {
          const key = note.audio_url
            ? `audio:${note.audio_url}`
            : String(note.anotacao || "")
                .trim()
                .toLocaleLowerCase("pt-BR");
          if (key) uniqueNotes.add(key);
        }
        if (Array.isArray(highlightsResult.data?.highlights)) {
          for (const item of highlightsResult.data.highlights as Array<Record<string, unknown>>) {
            if (item?.origem !== "ia") continue;
            const comment = String(item.comment || item.comentario || "")
              .trim()
              .toLocaleLowerCase("pt-BR");
            if (comment) uniqueNotes.add(comment);
          }
        }
        if (!cancelled) setAnotacoesCount(uniqueNotes.size);
      } catch {
        if (!cancelled) setAnotacoesCount(0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    artigo?.id,
    artigo?.numero,
    tabelaNome,
    showAnotacoesSheet,
    magicHighlights.length,
    anotacoesRefreshTick,
  ]);

  const handleCopy = async () => {
    if (!artigo) return;
    const text = `Art. ${artigo.numero}${tabelaNome ? ` — ${tabelaNome}` : ""}\n\n${artigo.caput}`;
    try {
      const { Capacitor } = await import("@capacitor/core");
      if (Capacitor.isNativePlatform()) {
        const { Clipboard } = await import("@capacitor/clipboard");
        await Clipboard.write({ string: text });
      } else {
        await copiarTexto(text);
      }
      toast.success("Artigo copiado", { position: "top-center" });
    } catch {
      try {
        await copiarTexto(text);
        toast.success("Artigo copiado", { position: "top-center" });
      } catch {
        toast.error("Não foi possível copiar", { position: "top-center" });
      }
    }
  };

  const openCreatePrompt = useCallback((newId: string) => {
    setCommentPrompt({ id: newId, show: true, mode: "create" });
    setCommentText("");
    setCommentTags([]);
    setTagDraft("");
  }, []);

  const handleTextSelection = useCallback(() => {
    if (!highlightMode) return;
    setTimeout(() => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) return;
      const anchor = sel.anchorNode;
      if (!anchor || !containerRef.current?.contains(anchor)) return;
      const newId = addHighlight();
      sel.removeAllRanges();
      if (newId) {
        openCreatePrompt(newId);
      }
    }, 40);
  }, [highlightMode, addHighlight, containerRef, openCreatePrompt]);

  // Mobile: Grifo instantâneo por toque e arraste
  useEffect(() => {
    if (!highlightMode || showEraseSheet) return;
    const container = containerRef.current;
    if (!container) return;

    let startCaret: { node: Node; offset: number; x: number; y: number } | null = null;
    let isDragging = false;

    const getCaret = (x: number, y: number): { node: Node; offset: number } | null => {
      const doc = document as unknown as {
        caretRangeFromPoint?: (x: number, y: number) => Range | null;
        caretPositionFromPoint?: (
          x: number,
          y: number,
        ) => { offsetNode: Node; offset: number } | null;
      };
      if (typeof doc.caretRangeFromPoint === "function") {
        const r = doc.caretRangeFromPoint(x, y);
        return r ? { node: r.startContainer, offset: r.startOffset } : null;
      }
      if (typeof doc.caretPositionFromPoint === "function") {
        const pos = doc.caretPositionFromPoint(x, y);
        return pos ? { node: pos.offsetNode, offset: pos.offset } : null;
      }
      return null;
    };

    const commitHighlight = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;
      const text = sel.toString().trim();
      if (!text) return;
      const anchor = sel.anchorNode;
      if (!anchor || !container.contains(anchor)) return;
      const newId = addHighlight();
      sel.removeAllRanges();
      if (newId) {
        openCreatePrompt(newId);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      const caret = getCaret(touch.clientX, touch.clientY);
      if (caret && container.contains(caret.node)) {
        startCaret = { node: caret.node, offset: caret.offset, x: touch.clientX, y: touch.clientY };
        isDragging = false;
      } else {
        startCaret = null;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!startCaret || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dist = Math.hypot(touch.clientX - startCaret.x, touch.clientY - startCaret.y);

      if (dist > 6) {
        isDragging = true;
        if (e.cancelable) e.preventDefault();

        const currentCaret = getCaret(touch.clientX, touch.clientY);
        if (currentCaret && container.contains(currentCaret.node)) {
          try {
            const liveRange = document.createRange();
            const comp = startCaret.node.compareDocumentPosition(currentCaret.node);
            if (
              comp & Node.DOCUMENT_POSITION_FOLLOWING ||
              (startCaret.node === currentCaret.node && startCaret.offset <= currentCaret.offset)
            ) {
              liveRange.setStart(startCaret.node, startCaret.offset);
              liveRange.setEnd(currentCaret.node, currentCaret.offset);
            } else {
              liveRange.setStart(currentCaret.node, currentCaret.offset);
              liveRange.setEnd(startCaret.node, startCaret.offset);
            }
            const sel = window.getSelection();
            if (sel) {
              sel.removeAllRanges();
              sel.addRange(liveRange);
            }
          } catch {
            // Ignora falhas pontuais ao tentar definir range de seleção no DOM
          }
        }
      }
    };

    const onTouchEnd = () => {
      if (isDragging) {
        isDragging = false;
        commitHighlight();
      }
      startCaret = null;
    };

    const onContextMenu = (e: Event) => {
      e.preventDefault();
    };

    container.addEventListener("touchstart", onTouchStart, { passive: true });
    container.addEventListener("touchmove", onTouchMove, { passive: false });
    container.addEventListener("touchend", onTouchEnd, { passive: true });
    container.addEventListener("contextmenu", onContextMenu);

    return () => {
      container.removeEventListener("touchstart", onTouchStart);
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("touchend", onTouchEnd);
      container.removeEventListener("contextmenu", onContextMenu);
    };
  }, [highlightMode, showEraseSheet, addHighlight, containerRef, openCreatePrompt]);

  // Hook isolado de comentários e IA
  const {
    isGeneratingAiNote,
    handleGerarAnotacaoIa,
    handleSaveComment,
    aiContent,
    aiLoading,
    aiGeneratingMode,
    aiGeneratingStep,
    splitSections,
  } = useArtigoCommentsAndAi({
    artigo,
    tabelaNome,
    isPremium,
    activeTab,
    setActiveTab,
    showTermosSheet,
    modificationInfo,
    highlights,
    updateHighlightComment,
    updateHighlightTags,
    setAnotacoesCount,
    setAnotacoesRefreshTick,
  });

  const handleDismissComment = useCallback(() => {
    setCommentPrompt(null);
    setCommentText("");
    setCommentTags([]);
    setTagDraft("");
  }, []);

  const addTagFromDraft = useCallback(() => {
    const t = tagDraft.trim().replace(/^#+/, "");
    if (!t) return;
    setCommentTags((prev) => (prev.includes(t) ? prev : [...prev, t]));
    setTagDraft("");
  }, [tagDraft]);

  const handleHoverHighlight = useCallback((id: string | null, rect?: DOMRect) => {
    if (tooltipTimeoutRef.current) clearTimeout(tooltipTimeoutRef.current);
    if (id && rect) {
      setTooltipData({ id, rect });
    } else {
      tooltipTimeoutRef.current = setTimeout(() => setTooltipData(null), 200);
    }
  }, []);

  const handleTapHighlight = useCallback(
    (id: string, _rect: DOMRect) => {
      const h = highlights.find((x) => x.id === id);
      if (!h) return;
      setCommentPrompt({ id, show: true, mode: "view" });
      setCommentText(h.comment || "");
      setCommentTags(h.tags || []);
      setTagDraft("");
    },
    [highlights],
  );

  const tooltipHighlight = tooltipData ? highlights.find((h) => h.id === tooltipData.id) : null;

  // Removido: useBodyScrollLock duplicado — já chamado na linha 104 com lockId

  // Auto-scroll to first modified line
  useEffect(() => {
    if (!artigo || !modificationInfo || modificationInfo.linhasModificadas.length === 0) return;
    const targetLine = modificationInfo.linhasModificadas[0];
    const timer = setTimeout(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const el = container.querySelector(`[data-line-index="${targetLine}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [artigo, modificationInfo]);

  // Hook isolado de processamento do texto legal
  const {
    nomenJuris,
    isRevogado,
    displayLines,
    lineSegmentMap,
    lineWordStartIndexes,
    activeRenderedWordIndex,
    timingsAtivos,
  } = useArtigoTextProcessing({
    artigo,
    tabelaNome,
    showNomenJuris,
    showRedacao,
    modificationInfo,
    narracaoWordTimings,
    narracaoDuration,
    narracaoAudioRef,
    activeNarracaoWordIndex,
  });

  narracaoTimingsRef.current = timingsAtivos;

  // Item 04: Marcos normativos para salto rápido e colapso inteligente de incisos
  const [collapsedIncisos, setCollapsedIncisos] = useState(false);

  useEffect(() => {
    setCollapsedIncisos(false);
  }, [artigo?.id]);

  const dispositivosLandmarks = useMemo(() => {
    return extractArtigoDispositivos(displayLines);
  }, [displayLines]);

  const totalIncisosCount = useMemo(() => {
    return dispositivosLandmarks.filter((d) => d.type === "inciso").length;
  }, [dispositivosLandmarks]);

  const incisoLineIndices = useMemo(() => {
    return new Set(
      dispositivosLandmarks.filter((d) => d.type === "inciso").map((d) => d.lineIndex),
    );
  }, [dispositivosLandmarks]);

  const visibleLineIndices = useMemo(() => {
    if (!collapsedIncisos || totalIncisosCount <= 4) return null;
    const allowed = new Set<number>();
    let count = 0;
    displayLines.forEach((_, idx) => {
      if (incisoLineIndices.has(idx)) {
        count++;
        if (count <= 3) allowed.add(idx);
      } else {
        allowed.add(idx);
      }
    });
    return allowed;
  }, [collapsedIncisos, totalIncisosCount, displayLines, incisoLineIndices]);

  // Determina qual linha (Caput, Parágrafo Único, Inciso, Alínea) está sendo narrada ativamente
  const activeNarracaoLineIndex = useMemo(() => {
    if (activeRenderedWordIndex < 0 || !lineWordStartIndexes?.length) {
      return -1;
    }
    for (let i = 0; i < displayLines.length; i++) {
      const start = lineWordStartIndexes[i] ?? 0;
      const end = lineWordStartIndexes[i + 1] ?? Infinity;
      if (activeRenderedWordIndex >= start && activeRenderedWordIndex < end) {
        return i;
      }
    }
    return -1;
  }, [activeRenderedWordIndex, lineWordStartIndexes, displayLines.length]);

  // Auto-scroll suave para o dispositivo ativo durante a reprodução da narração
  useEffect(() => {
    if (activeNarracaoLineIndex < 0 || !narracaoPlaying) return;
    const el = containerRef.current?.querySelector(
      `[data-line-index="${activeNarracaoLineIndex}"]`,
    ) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeNarracaoLineIndex, narracaoPlaying, containerRef]);

  // Se a narração alcançar um inciso recolhido, expande automaticamente para o usuário acompanhar
  useEffect(() => {
    if (
      activeNarracaoLineIndex >= 0 &&
      collapsedIncisos &&
      incisoLineIndices.has(activeNarracaoLineIndex)
    ) {
      setCollapsedIncisos(false);
    }
  }, [activeNarracaoLineIndex, collapsedIncisos, incisoLineIndices]);

  const handleJumpToDispositivo = useCallback(
    (targetLineIndex: number) => {
      if (collapsedIncisos) {
        setCollapsedIncisos(false);
      }
      requestAnimationFrame(() => {
        const el = containerRef.current?.querySelector(
          `[data-line-index="${targetLineIndex}"]`,
        ) as HTMLElement | null;
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.classList.add(
            "ring-2",
            "ring-primary",
            "bg-primary/20",
            "rounded-md",
            "transition-all",
            "duration-500",
          );
          import("@/lib/nativeHaptics").then(({ haptic }) => haptic.selection()).catch(() => {});
          setTimeout(() => {
            el.classList.remove("ring-2", "ring-primary", "bg-primary/20");
          }, 1400);
        }
      });
    },
    [collapsedIncisos, containerRef],
  );

  const iaFullSections: AiSection[] = useMemo(() => {
    if (!iaFull) return [];
    const parsed = parseAiSections(
      aiContent[iaFull.mode] || "",
      iaFull.mode === "exemplo" ? "---EXEMPLO---" : "---SECAO---",
    );

    if (iaFull.mode !== "explicacao" || !artigo?.caput) return parsed;

    // Identifica quais blocos realmente existem no texto do artigo
    const textLower = artigo.caput.toLowerCase();
    const hasParUnico = textLower.includes("parágrafo único");
    const hasIncisos =
      /(?:^|\n)[ivxlcdm]+\s*-/i.test(artigo.caput) ||
      /(?:^|\n)[ivxlcdm]+\s*\)/i.test(artigo.caput) ||
      /(?:^|\n)[ivxlcdm]+\s*\./i.test(artigo.caput);
    const hasParagrafos = /(?:^|\n)§/i.test(artigo.caput);

    return parsed.filter((sec) => {
      if (sec.id === "caput") return true;
      if (sec.id.startsWith("sec-")) return true;
      if (sec.id === "par-unico" && !hasParUnico) return false;
      if (sec.id.startsWith("inciso-") && !hasIncisos) return false;
      if (sec.id.startsWith("par-") && sec.id !== "par-unico" && !hasParagrafos) return false;
      return true;
    });
  }, [iaFull, aiContent, artigo?.caput]);

  const handleSheetClose = () => {
    import("@/lib/nativeHaptics").then((m) => m.haptic.selection());
    const currentAudio = narracaoAudioRef.current;
    if (narracaoPlaying && currentAudio && artigo) {
      narracaoAdoptedRef.current = true;
      stopProgressTracking();
      adoptNarracao({
        audio: currentAudio,
        artigo,
        tabelaNome,
        leiNome: tabelaNome,
        returnPath: location.pathname + location.search,
      });
    }
    onClose();
  };

  const anyPanelOpen =
    showPremiumGate ||
    showAnotacoesSheet ||
    showPerguntarSheet ||
    showPraticarSheet ||
    showQuestoesPanel ||
    showJurisPanel ||
    showVideoaulasListSheet ||
    showVideoaulaSheet ||
    showBaixarSheet ||
    showLembretesLocal ||
    showTermosSheet ||
    showGrafo ||
    showGrifoFoto;

  // Item 6: Atalhos de teclado no Desktop com cleanup estrito contra memory leak
  const desktopKeyHandlerRef = useRef({
    iaFull,
    activeActionMenu,
    showFontControls,
    showSharePanel,
    anyPanelOpen,
    handleSheetClose,
    setIaFull,
    setActiveTab,
    setActiveActionMenu,
    setShowFontControls,
    setShowSharePanel,
  });

  desktopKeyHandlerRef.current = {
    iaFull,
    activeActionMenu,
    showFontControls,
    showSharePanel,
    anyPanelOpen,
    handleSheetClose,
    setIaFull,
    setActiveTab,
    setActiveActionMenu,
    setShowFontControls,
    setShowSharePanel,
  };

  useEffect(() => {
    if (!isDesktop || !artigo) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignora atalhos se o usuário estiver digitando em campo de texto
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable ||
          target.closest('input, textarea, [contenteditable="true"]'))
      ) {
        return;
      }

      const state = desktopKeyHandlerRef.current;

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (state.iaFull) {
          state.setIaFull(null);
          state.setActiveTab("artigo");
        } else if (state.activeActionMenu) {
          state.setActiveActionMenu(null);
        } else if (state.showFontControls) {
          state.setShowFontControls(false);
        } else if (state.showSharePanel) {
          state.setShowSharePanel(false);
        } else if (!state.anyPanelOpen) {
          state.handleSheetClose();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDesktop, artigo]);

  if (!artigo) return null;

  return (
    <>
      <Sheet
        open={Boolean(artigo)}
        onOpenChange={(open) => {
          if (!open) {
            if (showPremiumGate || anyPanelOpen) return;
            handleSheetClose();
          }
        }}
        modal={!showPremiumGate && !anyPanelOpen}
      >
        <SheetContent
          data-artigo-sheet={artigo ? "open" : undefined}
          ref={(node: HTMLDivElement | null) => {
            sheetContentRef.current = node;
            setSheetNode(node);
          }}
          side="bottom"
          className={
            isDesktop
              ? "theme-vademecum-accent z-9999 flex min-h-0 flex-col gap-0 overflow-hidden overscroll-contain rounded-2xl border border-white/5 bg-[#0f0f0f] p-0 shadow-2xl [&>button:last-child]:hidden inset-0 top-0 bottom-0 mx-auto max-w-230 h-dvh max-h-dvh"
              : "theme-vademecum-accent z-9999 flex min-h-0 flex-col gap-0 overflow-hidden overscroll-contain rounded-none border-none bg-[#0f0f0f] p-0 pb-0! [&>button:last-child]:hidden inset-0 top-0 bottom-0 h-dvh max-h-dvh w-full pt-(--sai-top,env(safe-area-inset-top,0px))"
          }
          onInteractOutside={(e) => {
            const t = e.target as HTMLElement | null;
            if (
              showPremiumGate ||
              anyPanelOpen ||
              iaFull ||
              (t &&
                (t.closest("[data-premium-gate]") ||
                  t.closest("[data-radix-portal]") ||
                  t.closest("[data-artigo-rail]") ||
                  t.closest("[data-artigo-menu]") ||
                  t.closest("[data-artigo-ia-fullscreen]") ||
                  t.closest('[role="dialog"]')))
            ) {
              e.preventDefault();
            }
          }}
          onPointerDownOutside={(e) => {
            const t = e.target as HTMLElement | null;
            if (
              showPremiumGate ||
              anyPanelOpen ||
              iaFull ||
              (t &&
                (t.closest("[data-premium-gate]") ||
                  t.closest("[data-radix-portal]") ||
                  t.closest("[data-artigo-rail]") ||
                  t.closest("[data-artigo-menu]") ||
                  t.closest("[data-artigo-ia-fullscreen]") ||
                  t.closest('[role="dialog"]')))
            ) {
              e.preventDefault();
            }
          }}
        >
          <div className="shrink-0 flex justify-center pt-1.5 pb-0.5 bg-[#0f0f0f] sm:hidden">
            <div className="w-8 h-1 rounded-full bg-muted-foreground/20" />
          </div>

          {/* Barra sutil de progresso de leitura (GPU transform, zero re-render) */}
          <div className="shrink-0 h-[2px] w-full bg-white/[0.04] overflow-hidden">
            <div
              ref={readingProgressRef}
              className="h-full w-full bg-primary origin-left transition-transform duration-75 ease-out"
              style={{ transform: "scaleX(0)" }}
            />
          </div>

          <div
            ref={scrollContainerRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              const max = el.scrollHeight - el.clientHeight;
              const pct = max > 20 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0;
              if (readingProgressRef.current) {
                readingProgressRef.current.style.transform = `scaleX(${pct})`;
              }
            }}
            className="flex-1 overflow-y-auto min-h-0 relative overscroll-contain"
          >
            <ArtigoSheetHeader
              artigo={artigo}
              tabelaNome={tabelaNome}
              breadcrumb={breadcrumb}
              isFavorito={effectiveIsFavorito}
              onToggleFavorito={() => {
                if (!isPremium) {
                  openPremiumGate('favoritos' as any);
                  return;
                }
                handleToggleFavoritoInternal();
              }}
              isPremium={isPremium}
              openPremiumGate={openPremiumGate}
              showRedacao={showRedacao}
              setShowRedacao={setShowRedacao}
              showFontControls={showFontControls}
              setShowFontControls={setShowFontControls}
              fontSize={fontSize}
              setFontSize={setFontSize}
              fontFamily={fontFamily}
              setFontFamily={setFontFamily}
              lineHeight={lineHeight}
              setLineHeight={setLineHeight}
              bionicReading={bionicReading}
              setBionicReading={setBionicReading}
              readingGuide={readingGuide}
              setReadingGuide={setReadingGuide}
              onlineCount={onlineCount}
              highlightMode={highlightMode}
              voiceGrifoActive={voiceGrifoActive}
              onClose={handleSheetClose}
              planaltoUrl={planaltoUrl}
              showSharePanel={showSharePanel}
              selectedColor={selectedColor}
              setSelectedColor={setSelectedColor}
              clearAll={handleClearAllGrifos}
              magicMode={magicMode}
              magicHighlights={magicHighlights}
              onPrevArtigo={rest.onPrevArtigo}
              onNextArtigo={rest.onNextArtigo}
              hasPrev={rest.hasPrev}
              hasNext={rest.hasNext}
            />

            <Tabs
              value={activeTab}
              onValueChange={(v) => {
                if (showAnotacoesSheet || showPerguntarSheet || showPraticarSheet) return;
                const openIA = (mode: "explicacao" | "exemplo") => {
                  setActiveTab(mode);
                  setIaFull({ mode, sectionId: focusedSegment });
                };
                if (v === "explicacao" || v === "exemplo") {
                  if (!isPremium) {
                    openPremiumGate(v as PremiumFeatureKey);
                    return;
                  }
                  openIA(v);
                  return;
                }
                if (v === "termos") {
                  if (!isPremium) {
                    openPremiumGate("termos");
                    return;
                  }
                }
                setActiveTab(v);
              }}
              className="flex flex-col"
            >
              <ArtigoTabsNavigation modificationInfo={modificationInfo} />

              <TabsContent
                value="artigo"
                className="px-4 sm:px-6 pb-[calc(8.5rem+var(--sai-bottom,0px))] pt-3.5 relative"
              >

                <div
                  className="sticky top-1/2 -translate-y-1/2 left-0 right-0 flex items-center justify-center pointer-events-none z-0"
                  style={{ height: 0 }}
                >
                  <img
                    src={brasaoImg}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className="w-44 h-44 opacity-[0.045] object-contain pointer-events-none select-none"
                  />
                </div>

                <div className="max-w-[68ch] mx-auto">
                  {nomenJuris && (
                    <div className="mb-3">
                      <h4 className="text-primary font-bold text-base">
                        {showRedacao ? highlightTermos(nomenJuris, true) : stripRedacao(nomenJuris)}
                      </h4>
                    </div>
                  )}

                  {isRevogado && (
                    <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-purple-500/15 px-3 py-1 text-purple-300 text-xs font-semibold">
                      Dispositivo revogado
                    </div>
                  )}

                  {/* Item 04: Barra de Saltos Diretos por Dispositivos (Landmarks) e Colapso de Incisos */}
                  {dispositivosLandmarks.length > 1 && (
                    <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin scrollbar-thumb-white/10 select-none">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider shrink-0 mr-1">
                        <Compass className="w-3.5 h-3.5 text-primary" />
                        <span>Saltar:</span>
                      </div>
                      {dispositivosLandmarks.map((dm) => {
                        const isLandmarkActive = activeNarracaoLineIndex === dm.lineIndex;
                        return (
                          <button
                            key={`dm-${dm.type}-${dm.label}-${dm.lineIndex}`}
                            type="button"
                            onClick={() => handleJumpToDispositivo(dm.lineIndex)}
                            className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                              isLandmarkActive
                                ? "bg-primary/20 text-primary border border-primary/60 ring-1 ring-primary/40 font-semibold shadow-sm"
                                : "bg-muted/50 hover:bg-primary/20 text-muted-foreground hover:text-primary border border-border/50 hover:border-primary/40"
                            }`}
                          >
                            {dm.label}
                          </button>
                        );
                      })}

                      {totalIncisosCount > 3 && (
                        <button
                          type="button"
                          onClick={() => setCollapsedIncisos((prev) => !prev)}
                          className={`shrink-0 ml-auto flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-all border ${
                            collapsedIncisos
                              ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                              : "bg-muted/40 text-muted-foreground hover:text-foreground border-border/50"
                          }`}
                          title={
                            collapsedIncisos
                              ? "Expandir todos os incisos"
                              : "Recolher incisos longos"
                          }
                        >
                          <Layers className="w-3 h-3" />
                          <span>
                            {collapsedIncisos
                              ? `Expandir (${totalIncisosCount})`
                              : "Recolher incisos"}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  <div
                    ref={containerRef}
                    className={`space-y-4 text-base ${FONT_FAMILY_CLASSES[fontFamily] || "font-sans"} ${LINE_HEIGHT_CLASSES[lineHeight] || "leading-[1.8]"} ${readingGuide ? "reading-guide-active" : ""} ${
                      highlightMode ? "select-text cursor-text highlight-selectable" : ""
                    }`}
                    style={
                      highlightMode
                        ? ({
                            WebkitUserSelect: "text",
                            userSelect: "text",
                            WebkitTouchCallout: "none",
                            WebkitTapHighlightColor: "transparent",
                            "--hl-selection": selectedColor,
                          } as React.CSSProperties)
                        : undefined
                    }
                    onContextMenu={(e) => {
                      if (highlightMode) {
                        e.preventDefault();
                        e.stopPropagation();
                      }
                    }}
                    onMouseUp={handleTextSelection}
                    onTouchEnd={handleTextSelection}
                  >
                    {displayLines.map((line, i) => {
                      if (visibleLineIndices && !visibleLineIndices.has(i)) {
                        return null;
                      }

                      const isThirdVisibleInciso =
                        collapsedIncisos &&
                        totalIncisosCount > 3 &&
                        incisoLineIndices.has(i) &&
                        Array.from(visibleLineIndices || [])
                          .filter((idx) => incisoLineIndices.has(idx))
                          .indexOf(i) === 2;

                      const isLineActive = activeNarracaoLineIndex === i;

                      return (
                        <Fragment key={`line-frag-${i}`}>
                          <ArtigoLineRenderer
                            key={`line-${i}`}
                            line={line}
                            lineIndex={i}
                            isFirst={i === 0}
                            modificationInfo={modificationInfo}
                            showRedacao={showRedacao}
                            isRevogado={isRevogado}
                            fontSize={fontSize}
                            fontFamily={fontFamily}
                            lineHeight={lineHeight}
                            bionicReading={bionicReading}
                            readingGuide={readingGuide}
                            highlightMode={highlightMode}
                            focusedSegment={focusedSegment}
                            selectedColor={selectedColor}
                            lineSegmentMap={lineSegmentMap}
                            artigoNumero={artigo?.numero}
                            magicMode={magicMode}
                            magicHighlights={magicHighlights}
                            handleRemoveSingleMagicHighlight={handleRemoveSingleMagicHighlight}
                            setMagicTooltip={setMagicTooltip}
                            narracaoPlaying={narracaoPlaying}
                            isLineActive={isLineActive}
                            activeRenderedWordIndex={activeRenderedWordIndex}
                            lineWordStartIndex={lineWordStartIndexes[i] || 0}
                            lineHighlights={getLineHighlights(i)}
                            removeHighlight={removeHighlight}
                            handleHoverHighlight={handleHoverHighlight}
                            handleTapHighlight={handleTapHighlight}
                            setFocusedSegment={setFocusedSegment}
                          />

                          {isThirdVisibleInciso && (
                            <button
                              type="button"
                              onClick={() => setCollapsedIncisos(false)}
                              className="w-full my-3 p-3.5 rounded-xl border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary flex items-center justify-between text-xs font-semibold tracking-wide transition-all shadow-sm group active:scale-[0.99]"
                            >
                              <span className="flex items-center gap-2">
                                <ChevronDown className="w-4 h-4 text-primary group-hover:translate-y-0.5 transition-transform" />
                                <span>
                                  +{totalIncisosCount - 3} incisos recolhidos para leitura rápida
                                </span>
                              </span>
                              <span className="px-2 py-0.5 rounded bg-primary/20 text-[11px] font-bold uppercase tracking-wider text-primary border border-primary/30">
                                Expandir todos
                              </span>
                            </button>
                          )}
                        </Fragment>
                      );
                    })}
                  </div>
                </div>

                <GrifoCommentPrompt
                  commentPrompt={commentPrompt}
                  highlights={highlights}
                  selectedColor={selectedColor}
                  commentText={commentText}
                  setCommentText={setCommentText}
                  commentTags={commentTags}
                  setCommentTags={setCommentTags}
                  tagDraft={tagDraft}
                  setTagDraft={setTagDraft}
                  isGeneratingAiNote={isGeneratingAiNote}
                  handleGerarAnotacaoIa={() => handleGerarAnotacaoIa(commentPrompt, setCommentText)}
                  handleDismissComment={handleDismissComment}
                  handleSaveComment={() =>
                    handleSaveComment(commentPrompt, commentText, commentTags, handleDismissComment)
                  }
                  removeHighlight={removeHighlight}
                  addTagFromDraft={addTagFromDraft}
                />

                <AnimatePresence>
                  {tooltipData && tooltipHighlight?.comment && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 5 }}
                      className="fixed z-80 w-[min(20rem,calc(100vw-2rem))] bg-popover border border-border rounded-xl shadow-xl px-4 py-3"
                      style={{
                        top: tooltipData.rect.top - 8,
                        left: Math.max(
                          16,
                          Math.min(tooltipData.rect.left, window.innerWidth - 336),
                        ),
                        transform: "translateY(-100%)",
                      }}
                      onMouseEnter={() => {
                        if (tooltipTimeoutRef.current) clearTimeout(tooltipTimeoutRef.current);
                      }}
                      onMouseLeave={() => setTooltipData(null)}
                    >
                      <p className="text-[clamp(1rem,4.2vw,1.125rem)] text-foreground leading-normal">
                        {tooltipHighlight.tags?.includes("voz") && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 mr-2 rounded bg-emerald-500/20 text-emerald-400 text-[11px] font-bold uppercase tracking-wider">
                            <Mic className="w-3 h-3" /> Voz
                          </span>
                        )}
                        {tooltipHighlight.comment}
                      </p>
                      <div
                        className="absolute w-2 h-2 bg-popover border-r border-b border-border rotate-45"
                        style={{ bottom: -5, left: 16 }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <ArtigoMagicTooltipModal
                  magicTooltip={magicTooltip}
                  onClose={() => setMagicTooltip(null)}
                  onRemoveSingleMagicHighlight={handleRemoveSingleMagicHighlight}
                />
              </TabsContent>

              <ArtigoTabExplicacao
                artigo={artigo}
                modificationInfo={modificationInfo}
                isPremium={isPremium}
                openPremiumGate={openPremiumGate}
                aiLoading={Boolean(aiLoading.explicacao)}
                aiContent={aiContent.explicacao}
                fontSize={fontSize}
                splitSections={splitSections}
              />

              <ArtigoTabExemplo
                isPremium={isPremium}
                openPremiumGate={openPremiumGate}
                aiLoading={Boolean(aiLoading.exemplo)}
                aiContent={aiContent.exemplo}
                fontSize={fontSize}
                splitSections={splitSections}
              />

              <ArtigoTabTermos
                isPremium={isPremium}
                openPremiumGate={openPremiumGate}
                aiLoading={Boolean(aiLoading.termos)}
                aiContent={aiContent.termos}
                fontSize={fontSize}
                splitSections={splitSections}
              />
            </Tabs>
          </div>

          {(activeTab ?? "artigo") === "artigo" && (
            <ArtigoActionMenuSheet
              activeActionMenu={activeActionMenu}
              setActiveActionMenu={setActiveActionMenu}
              tabelaNome={tabelaNome}
              artigoNumero={artigo?.numero}
              requireOnline={requireOnline}
              gateFeature={gateFeature}
              navigate={navigate}
              setShowVideoaulasListSheet={setShowVideoaulasListSheet}
              setShowTermosSheet={setShowTermosSheet}
              setShowHistoricoSheet={setShowHistoricoSheet}
              setShowPerguntarSheet={setShowPerguntarSheet}
              setShowGrafo={setShowGrafo}
              handleCopy={handleCopy}
              setShowLembretesLocal={setShowLembretesLocal}
              setShowBaixarSheet={setShowBaixarSheet}
              setShowSharePanel={setShowSharePanel}
              highlightMode={highlightMode}
              toggleMode={toggleMode}
              magicMode={magicMode}
              magicLoading={magicLoading}
              magicHighlightsCount={magicHighlights.length}
              handleToggleMagic={handleToggleMagic}
              setVoiceGrifoActive={setVoiceGrifoActive}
              setShowGrifoFoto={setShowGrifoFoto}
              eraseSheetHighlightsCount={eraseSheetHighlights.length}
              setShowEraseSheet={setShowEraseSheet}
              grifoIaDefaultOn={grifoIaDefaultOn}
              setGrifoIaDefault={setGrifoIaDefault}
            />
          )}

          {(activeTab ?? "artigo") === "artigo" && !isDesktop && (
            <ArtigoBottomBar
              highlightMode={highlightMode}
              voiceGrifoActive={voiceGrifoActive}
              setShowEraseSheet={setShowEraseSheet}
              activeActionMenu={activeActionMenu}
              setActiveActionMenu={setActiveActionMenu}
              isPremium={isPremium}
              openPremiumGate={openPremiumGate}
              setShowPraticarSheet={setShowPraticarSheet}
              voicePhase={voicePhase}
              voicePanelRef={voicePanelRef}
              setVoiceGrifoActive={setVoiceGrifoActive}
              toggleMode={toggleMode}
              handleNarrarButtonPress={handleNarrarButtonPress}
              narracaoLoading={narracaoLoading}
              narracaoPlaying={narracaoPlaying}
              narracaoUrl={narracaoUrl}
              narracaoRingRef={narracaoRingRef}
              setShowAnotacoesSheet={setShowAnotacoesSheet}
              setShowFontControls={setShowFontControls}
              anotacoesCount={anotacoesCount}
              magicMode={magicMode}
              magicLoading={magicLoading}
              highlightsCount={highlights.length + magicHighlights.length}
            />
          )}

          <GrifoMagicoLoader open={magicLoading} />

          <ArtigoGrifoTopBar
            isVisible={(highlightMode || voiceGrifoActive) && (activeTab ?? "artigo") === "artigo"}
            voiceGrifoActive={voiceGrifoActive}
            onCloseGrifo={() => {
              if (voiceGrifoActive) {
                try {
                  voicePanelRef.current?.stop();
                } catch {
                  // Ignora erro ao interromper painel de voz
                }
                setVoiceGrifoActive(false);
              } else {
                toggleMode();
              }
            }}
          />

          <GrifoVoicePanel
            ref={voicePanelRef}
            active={voiceGrifoActive}
            linhas={displayLines}
            onPhaseChange={setVoicePhase}
            onDeactivate={() => setVoiceGrifoActive(false)}
            onApplyPassages={(passages) => {
              for (const p of passages) {
                addHighlightAtOffsets(p.lineIndex, p.startOffset, p.endOffset, p.text, p.color);
              }
            }}
          />

          <ArtigoPraticarModal
            showPraticarSheet={showPraticarSheet}
            setShowPraticarSheet={setShowPraticarSheet}
            artigoNumero={artigo?.numero}
            tabelaNome={tabelaNome}
            isPremium={isPremium}
            openPremiumGate={openPremiumGate}
            isDesktop={isDesktop}
            setShowQuestoesPanel={setShowQuestoesPanel}
            navigate={navigate}
          />

          <ArtigoTermosSheet
            open={showTermosSheet}
            onOpenChange={setShowTermosSheet}
            loading={aiLoading.termos}
            content={aiContent.termos}
            fontSize={fontSize}
          />

          <ArtigoHistoricoSheet
            open={showHistoricoSheet}
            onOpenChange={setShowHistoricoSheet}
            artigo={artigo}
            caput={artigo?.caput}
          />
        </SheetContent>
      </Sheet>

      <ArtigoOverlays
        showEraseSheet={showEraseSheet}
        setShowEraseSheet={setShowEraseSheet}
        eraseSheetHighlights={eraseSheetHighlights}
        handleRemoveGrifosByColor={handleRemoveGrifosByColor}
        handleClearAllGrifos={handleClearAllGrifos}
        showVoiceSheet={showVoiceSheet}
        setShowVoiceSheet={setShowVoiceSheet}
        displayLines={displayLines}
        addHighlightAtOffsets={addHighlightAtOffsets}
        narracaoLoading={narracaoLoading}
        narracaoStepIdx={narracaoStepIdx}
        aiGeneratingMode={aiGeneratingMode}
        aiGeneratingStep={aiGeneratingStep}
        showVideoaulaSheet={showVideoaulaSheet}
        setShowVideoaulaSheet={setShowVideoaulaSheet}
        videoaula={videoaula}
        setVideoaula={setVideoaula}
        showVideoaulasListSheet={showVideoaulasListSheet}
        setShowVideoaulasListSheet={setShowVideoaulasListSheet}
        tabelaNome={tabelaNome}
        artigo={artigo}
        showAnotacoesSheet={showAnotacoesSheet}
        setShowAnotacoesSheet={setShowAnotacoesSheet}
        setAnotacoesCount={setAnotacoesCount}
        showPerguntarSheet={showPerguntarSheet}
        setShowPerguntarSheet={setShowPerguntarSheet}
        showGrafo={showGrafo}
        setShowGrafo={setShowGrafo}
        showPremiumGate={showPremiumGate}
        setShowPremiumGate={setShowPremiumGate}
        premiumGateFeature={premiumGateFeature}
        premiumGateDesc={premiumGateDesc}
        showLembretesLocal={showLembretesLocal}
        setShowLembretesLocal={setShowLembretesLocal}
        showBaixarSheet={showBaixarSheet}
        setShowBaixarSheet={setShowBaixarSheet}
        showGrifoFoto={showGrifoFoto}
        setShowGrifoFoto={setShowGrifoFoto}
      />

      {isDesktop && artigo && (
        <>
          <ArtigoSidePanel
            open={showQuestoesPanel}
            onClose={() => setShowQuestoesPanel(false)}
            widthClass="w-[min(40rem,94vw)]"
          >
            <Suspense
              fallback={
                <div className="flex justify-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              }
            >
              {showQuestoesPanel && (
                <QuizView
                  tabelaNome={tabelaNome || ""}
                  artigoNumero={String(artigo.numero)}
                  leiNome={tabelaNome || ""}
                  onBack={() => setShowQuestoesPanel(false)}
                />
              )}
            </Suspense>
          </ArtigoSidePanel>

          <ArtigoSidePanel
            open={showJurisPanel}
            onClose={() => setShowJurisPanel(false)}
            widthClass="w-[min(40rem,94vw)]"
          >
            <Suspense
              fallback={
                <div className="flex justify-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              }
            >
              {showJurisPanel && (
                <JurisprudenciaArtigoView
                  embedded
                  slugLeiProp={tabelaNome || ""}
                  numeroArtigoProp={encodeURIComponent(String(artigo.numero))}
                  onBack={() => setShowJurisPanel(false)}
                />
              )}
            </Suspense>
          </ArtigoSidePanel>
        </>
      )}

      <ArtigoDesktopRails
        isDesktop={isDesktop}
        artigo={artigo}
        activeTab={activeTab}
        handleNarrarButtonPress={handleNarrarButtonPress}
        activeActionMenu={activeActionMenu}
        setActiveActionMenu={setActiveActionMenu}
        isPremium={isPremium}
        openPremiumGate={openPremiumGate}
        gateFeature={gateFeature}
        setShowAnotacoesSheet={setShowAnotacoesSheet}
        setShowPraticarSheet={setShowPraticarSheet}
        requireOnline={requireOnline}
        tabelaNome={tabelaNome}
        setShowJurisPanel={setShowJurisPanel}
        navigate={navigate}
        setShowVideoaulasListSheet={setShowVideoaulasListSheet}
        setShowTermosSheet={setShowTermosSheet}
        setShowHistoricoSheet={setShowHistoricoSheet}
        setShowPerguntarSheet={setShowPerguntarSheet}
        setShowGrafo={setShowGrafo}
        handleCopy={handleCopy}
        setShowLembretesLocal={setShowLembretesLocal}
        setShowBaixarSheet={setShowBaixarSheet}
        setShowSharePanel={setShowSharePanel}
        setShowFontControls={setShowFontControls}
        setShowCommentPanel={setShowCommentPanel}
        anyPanelOpen={anyPanelOpen}
        selectionPill={selectionPill}
      />

      <NarracaoMenuDrawer
        open={showNarracaoMenu}
        onOpenChange={setShowNarracaoMenu}
        options={narracaoMenuOptions}
        artigoNumero={artigo?.numero}
      />

      <ArtigoIAFullscreen
        open={Boolean(iaFull && artigo)}
        mode={iaFull?.mode || "explicacao"}
        artigoNumero={
          artigo
            ? /^\d/.test((artigo.numero || "").trim())
              ? `Art. ${artigo.numero}`
              : artigo.numero
            : ""
        }
        leiNome={LEIS_CATALOG.find((l) => l.tabela_nome === tabelaNome)?.nome || tabelaNome}
        sections={iaFullSections}
        loading={iaFull ? Boolean(aiLoading[iaFull.mode]) : false}
        initialSectionId={iaFull?.sectionId ?? null}
        fontSize={fontSize}
        portalContainer={sheetNode}
        onClose={() => {
          setIaFull(null);
          setActiveTab("artigo");
        }}
      />
    </>
  );
};

export default ArtigoBottomSheet;
