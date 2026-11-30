import React, { useEffect, useRef, useState, useMemo } from "react";
import { getCurrentSessionUser } from "@/lib/authSessionCache";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Bookmark,
  ChevronDown,
  Clock,
  BookOpen,
  Share2,
  ArrowUpRight,
  Heart,
  Type,
  Plus,
  Minus,
  MessageCircle,
  Quote,
  AlertTriangle,
  Lightbulb,
  Scale,
  Clapperboard,
} from "lucide-react";
import { useBlogFavorites } from "@/hooks/useBlogFavorites";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { useNavigate } from "react-router-dom";
import { useIsDesktop } from "@/hooks/use-desktop";
import ShareSheet from "@/components/vademecum/sheets/ShareSheet";
import BlogPostComments from "@/components/vademecum/blog/BlogPostComments";
import type { BlogPost } from "@/data/blogPosts";
import BlogCoverImage from "@/components/BlogCoverImage";
import { blogHero } from "@/lib/blogImg";
import { supabase } from "@/integrations/supabase/client";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useBodyScrollLock, resetBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { removerEmojis } from "@/lib/textoSemEmoji";
import FloatingCoverIcons from "@/components/blog/FloatingCoverIcons";

interface CalloutInfo {
  type: "warning" | "tip" | "legal";
  title: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  cardBorder: string;
  cardBg: string;
  accentGradient: string;
  icon: React.ReactNode;
  cleanedChildren: React.ReactNode;
}

function parseCallout(children: React.ReactNode): CalloutInfo | null {
  const childArray = React.Children.toArray(children);
  const pIndex = childArray.findIndex(
    (c) =>
      React.isValidElement(c) &&
      (c.type === "p" || (typeof c.type === "string" && c.type.toLowerCase() === "p"))
  );

  if (pIndex === -1) return null;
  const pElem = childArray[pIndex] as React.ReactElement<{ children?: React.ReactNode }>;
  if (!pElem || !pElem.props?.children) return null;

  const pContent = React.Children.toArray(pElem.props.children);
  if (pContent.length === 0) return null;

  const firstNode = pContent[0];
  let prefix = "";

  if (React.isValidElement<{ children?: React.ReactNode }>(firstNode) && (firstNode.type === "strong" || firstNode.type === "b")) {
    const rawStrong = firstNode.props.children;
    prefix = typeof rawStrong === "string" ? rawStrong : Array.isArray(rawStrong) ? rawStrong.join("") : String(rawStrong || "");
  } else if (typeof firstNode === "string") {
    prefix = firstNode;
  }

  const cleanPrefix = prefix.trim().replace(/^[:\s*–—-]+|[:\s*–—-]+$/g, "");

  let type: "warning" | "tip" | "legal" | null = null;
  let title = "";

  if (
    /ponto de aten[çc][ãa]o/i.test(cleanPrefix) ||
    /aten[çc][ãa]o/i.test(cleanPrefix) ||
    /cuidado/i.test(cleanPrefix) ||
    /alerta/i.test(cleanPrefix) ||
    /importante/i.test(cleanPrefix)
  ) {
    type = "warning";
    title = cleanPrefix.toUpperCase().includes("PONTO DE ATENÇÃO")
      ? "PONTO DE ATENÇÃO"
      : cleanPrefix.toUpperCase() || "ATENÇÃO";
  } else if (
    /destaque pr[áa]tico/i.test(cleanPrefix) ||
    /dica/i.test(cleanPrefix) ||
    /exemplo/i.test(cleanPrefix)
  ) {
    type = "tip";
    title = cleanPrefix.toUpperCase().includes("DESTAQUE PRÁTICO")
      ? "DESTAQUE PRÁTICO"
      : cleanPrefix.toUpperCase() || "DESTAQUE PRÁTICO";
  } else if (
    /defini[çc][ãa]o legal/i.test(cleanPrefix) ||
    /legisla[çc][ãa]o/i.test(cleanPrefix) ||
    /artigo/i.test(cleanPrefix) ||
    /jurisprud[êe]ncia/i.test(cleanPrefix)
  ) {
    type = "legal";
    title = cleanPrefix.toUpperCase().includes("DEFINIÇÃO LEGAL")
      ? "DEFINIÇÃO LEGAL"
      : cleanPrefix.toUpperCase() || "DEFINIÇÃO LEGAL";
  }

  if (!type) return null;

  // Limpa o parágrafo inicial removendo o prefixo em negrito e pontuação excedente
  const remainingInP = [...pContent.slice(1)];
  if (remainingInP.length > 0 && typeof remainingInP[0] === "string") {
    remainingInP[0] = (remainingInP[0] as string).replace(/^[\s:–—-]+/, "");
  }

  const newP =
    remainingInP.length > 0
      ? React.cloneElement(pElem, {
          ...pElem.props,
          children: remainingInP,
        })
      : null;

  const updatedChildren = [...childArray];
  if (newP) {
    updatedChildren[pIndex] = newP;
  } else {
    updatedChildren.splice(pIndex, 1);
  }

  if (type === "warning") {
    return {
      type,
      title,
      badgeBg: "bg-rose-500/15 dark:bg-rose-500/20",
      badgeBorder: "border-rose-500/40",
      badgeText: "text-rose-600 dark:text-rose-300",
      cardBorder: "border-rose-500/30",
      cardBg: "bg-gradient-to-br from-rose-500/[0.08] via-rose-500/[0.03] to-card",
      accentGradient: "from-rose-500 to-amber-500",
      icon: <AlertTriangle className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />,
      cleanedChildren: updatedChildren,
    };
  }

  if (type === "tip") {
    return {
      type,
      title,
      badgeBg: "bg-emerald-500/15 dark:bg-emerald-500/20",
      badgeBorder: "border-emerald-500/40",
      badgeText: "text-emerald-600 dark:text-emerald-300",
      cardBorder: "border-emerald-500/30",
      cardBg: "bg-gradient-to-br from-emerald-500/[0.08] via-emerald-500/[0.03] to-card",
      accentGradient: "from-emerald-500 to-teal-400",
      icon: <Lightbulb className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />,
      cleanedChildren: updatedChildren,
    };
  }

  return {
    type,
    title,
    badgeBg: "bg-blue-500/15 dark:bg-blue-500/20",
    badgeBorder: "border-blue-500/40",
    badgeText: "text-blue-600 dark:text-blue-300",
    cardBorder: "border-blue-500/30",
    cardBg: "bg-gradient-to-br from-blue-500/[0.08] via-blue-500/[0.03] to-card",
    accentGradient: "from-blue-500 to-indigo-500",
    icon: <Scale className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />,
    cleanedChildren: updatedChildren,
  };
}

function sanitizeBlogMarkdown(raw?: string | null): string {
  if (!raw) return "";
  let text = raw.replace(/\\n/g, "\n");

  // Remove pictogramas/emojis brutos
  text = removerEmojis(text);

  // Remove aspas duplicadas ou soltas coladas a blockquotes ou asteriscos (ex: `> ""** Ponto de Atenção:**`)
  text = text.replace(/^(\s*>\s*)["”'“]{1,3}\s*\*\*/gm, "$1**");
  text = text.replace(/^(\s*>\s*)["”'“]{1,3}\s*/gm, "$1");

  // Corrige negrito do CommonMark onde espaços quebram o delimiter run (ex: `** Ponto` -> `**Ponto`)
  text = text.replace(/\*\*\s+([^\n*]+?)\s*\*\*/g, "**$1**");
  text = text.replace(/\*\*\s*([^\n*]+?)\s+\*\*/g, "**$1**");

  // Corrige itálico com espaços indevidos
  text = text.replace(/(^|[^*])\*\s+([^\n*]+?)\s*\*(?!\*)/g, "$1*$2*");

  // Remove aspas soltas no final de linhas de citação (ex: `específicas."`)
  text = text.replace(/^(\s*>[^\n]*?)["”'“]{1,3}\s*$/gm, "$1");

  // Normaliza divisórias
  text = text.replace(/([^\n])\n---/g, "$1\n\n---");
  text = text.replace(/\n---\n([^\n])/g, "\n---\n\n$1");

  // Garante espaço após títulos de markdown: `#Título` -> `# Título`
  text = text.replace(/^(#{1,6})([^\s#])/gm, "$1 $2");

  return text.trim();
}

interface Props {
  post: BlogPost | null;
  onClose: () => void;
  showGoTo?: boolean;
  /** Renderiza inline (para layout lista+detalhe no desktop) — sem portal, sem overlay, sem lock de scroll. */
  inline?: boolean;
}

export default function BlogPostSheet({ post, onClose, showGoTo = false, inline = false }: Props) {
  const mountedAt = useRef(0);
  useEffect(() => {
    if (post) mountedAt.current = Date.now();
  }, [!!post]);

  const handleClose = () => {
    if (Date.now() - mountedAt.current < 400) return;
    resetBodyScrollLock();
    onClose();
  };

  useEscapeKey(!!post && !inline, handleClose);
  const isDesktop = useIsDesktop();
  const navigate = useNavigate();
  const [fontSize, setFontSize] = useState(17);
  const [shareOpen, setShareOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [fontOpen, setFontOpen] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const { favoriteIds, toggleFavorite } = useBlogFavorites();
  const isSaved = !!post && favoriteIds.includes(post.id);

  useEffect(() => {
    setIframeLoaded(false);
  }, [post?.id]);
  // O conteúdo completo é carregado sob demanda (a lista vem sem markdown para
  // abrir o Blogger instantaneamente).
  const [conteudo, setConteudo] = useState<string>(post?.conteudo_md || "");
  const sanitizedContent = useMemo(() => sanitizeBlogMarkdown(conteudo), [conteudo]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const incFont = () => setFontSize((s) => Math.min(24, s + 2));
  const decFont = () => setFontSize((s) => Math.max(12, s - 2));

  useEffect(() => {
    if (post && scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [post?.id]);

  // Pré-carregamento imediato e em paralelo de todas as imagens inline do artigo
  useEffect(() => {
    if (!conteudo) return;
    const regex = /!\[.*?\]\((https?:\/\/[^\s)]+)\)/g;
    let m;
    while ((m = regex.exec(conteudo)) !== null) {
      if (m[1]) {
        const img = new Image();
        img.decoding = "async";
        img.src = m[1];
      }
    }
    if (post?.imagem_url) {
      const cover = new Image();
      cover.decoding = "async";
      cover.src = post.imagem_url;
    }
  }, [conteudo, post?.imagem_url]);

  useEffect(() => {
    if (!post) return;
    if (post.conteudo_md) {
      setConteudo(post.conteudo_md);
      return;
    }
    let cancelled = false;
    setConteudo("");
    supabase
      .from("blog_edicao_posts")
      .select("conteudo_md")
      .eq("id", post.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data?.conteudo_md) setConteudo(data.conteudo_md as string);
      });
    return () => {
      cancelled = true;
    };
  }, [post?.id, post?.conteudo_md]);

  // Trava scroll do fundo enquanto o painel estiver aberto — usa o lock global
  // (contador compartilhado) para não conflitar com sheets empilhados
  // (comentários, compartilhar), que antes deixavam o body travado ao fechar.
  useBodyScrollLock(!!post && !inline);

  // Registra visualização + carrega estado de curtida do usuário
  useEffect(() => {
    if (!post) return;
    let cancelled = false;
    import("@/lib/appEvents")
      .then(({ appEvents }) => appEvents.abrirBlog({ post_id: post.id, titulo: post.titulo }))
      .catch(() => {});
    (async () => {
      const user = await getCurrentSessionUser();
      // view (best-effort, sem bloquear UI)
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("blog:post-seen", { detail: post.id }));
      }
      supabase
        .from("blog_post_views")
        .insert({
          post_id: post.id,
          user_id: user?.id ?? null,
          session_id:
            typeof window !== "undefined"
              ? window.sessionStorage.getItem("sid") ||
                (() => {
                  const s = crypto.randomUUID();
                  window.sessionStorage.setItem("sid", s);
                  return s;
                })()
              : null,
        })
        .then(() => {});
      if (!user) {
        if (!cancelled) setLiked(false);
        return;
      }
      const { data } = await supabase
        .from("blog_post_likes")
        .select("id")
        .eq("post_id", post.id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled) setLiked(!!data);
    })();
    return () => {
      cancelled = true;
    };
  }, [post?.id]);

  const [scrollProgress, setScrollProgress] = useState(0);
  const toggleLike = async () => {
    if (!post || likeBusy) return;
    setLikeBusy(true);
    const user = await getCurrentSessionUser();
    if (!user) {
      setLikeBusy(false);
      return;
    }
    const next = !liked;
    setLiked(next); // otimista
    if (next) {
      const { error } = await supabase
        .from("blog_post_likes")
        .insert({ post_id: post.id, user_id: user.id });
      if (error) setLiked(false);
    } else {
      const { error } = await supabase
        .from("blog_post_likes")
        .delete()
        .eq("post_id", post.id)
        .eq("user_id", user.id);
      if (error) setLiked(true);
    }
    setLikeBusy(false);
  };

  const content = (
    <AnimatePresence>
      {post && (
        <>
          {!inline && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, pointerEvents: "none" }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 z-50 bg-black/80"
              onClick={handleClose}
            />
          )}
          <motion.div
            key={inline ? post.id : "sheet"}
            role={inline ? "region" : "dialog"}
            aria-label={post ? `Artigo: ${post.titulo}` : "Detalhes do artigo"}
            aria-modal={!inline}
            initial={inline ? { opacity: 0, y: 8 } : { y: "100%" }}
            animate={inline ? { opacity: 1, y: 0 } : { y: 0 }}
            exit={inline ? { opacity: 0, y: 8 } : { y: "100%", pointerEvents: "none" }}
            transition={
              inline
                ? { duration: 0.22, ease: "easeOut" }
                : { type: "spring", damping: 30, stiffness: 340 }
            }
            className={
              inline
                ? "relative h-full w-full bg-[#0D0D0D] border border-white/10 rounded-2xl flex flex-col overflow-hidden shadow-xl"
                : post.html_url
                  ? "fixed inset-0 z-50 bg-[#09090B] flex flex-col overflow-hidden pb-[var(--sai-bottom,env(safe-area-inset-bottom,0px))]"
                  : isDesktop
                    ? "fixed z-50 inset-x-0 mx-auto top-[3vh] bottom-[3vh] bg-[#0D0D0D] border border-white/10 rounded-3xl flex flex-col w-[960px] max-w-[94vw] shadow-2xl overflow-hidden"
                    : "fixed inset-0 z-50 bg-[#0D0D0D] flex flex-col overflow-hidden pb-[var(--sai-bottom,env(safe-area-inset-bottom,0px))]"
            }
          >
            {post.html_url ? (
              <div className="flex flex-col h-full w-full">
                {/* Barra superior nativa do leitor interativo */}
                <header className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 pt-[calc(0.5rem+var(--sai-top,env(safe-area-inset-top,0px)))] pb-2.5 bg-[#0D0D10]/95 backdrop-blur-md border-b border-white/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={handleClose}
                      aria-label="Voltar"
                      className="w-12 h-12 sm:w-[52px] sm:h-[52px] shrink-0 flex items-center justify-center rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white active:scale-95 transition-all cursor-pointer"
                    >
                      <ArrowLeft className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.4} />
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                        <span className="truncate">{post.tema || "Leis"}</span>
                        <span className="text-zinc-600">•</span>
                        <span className="inline-flex items-center gap-1 text-zinc-400 normal-case font-normal">
                          <Clapperboard className="w-3 h-3 text-sky-400" />
                          Artigo + Animação Narrada
                        </span>
                      </div>
                      <h2 className="font-serif font-bold text-sm sm:text-base text-white truncate leading-snug">
                        {post.titulo}
                      </h2>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <button
                      onClick={() => toggleFavorite(post.id)}
                      aria-label={isSaved ? "Remover dos salvos" : "Salvar artigo"}
                      className={`w-11 h-11 flex items-center justify-center rounded-xl border transition-all cursor-pointer active:scale-95 ${
                        isSaved
                          ? "bg-sky-500/20 border-sky-400/40 text-sky-400"
                          : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"
                      }`}
                    >
                      <Bookmark className={`w-5 h-5 ${isSaved ? "fill-current" : ""}`} />
                    </button>
                  </div>
                </header>

                {/* Container do Artigo HTML Editorial + Animação Narrada */}
                <div className="relative flex-1 w-full bg-[#09090B]">
                  {!iframeLoaded && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#09090B] text-zinc-400 z-10 pointer-events-none">
                      <div className="w-10 h-10 rounded-full border-2 border-sky-400/30 border-t-sky-400 animate-spin" />
                      <span className="text-xs font-serif italic">Carregando artigo e animação narrada...</span>
                    </div>
                  )}
                  <iframe
                    key={post.id}
                    src={post.html_url}
                    title={post.titulo}
                    onLoad={() => setIframeLoaded(true)}
                    allow="autoplay; fullscreen"
                    className="w-full h-full border-0 block bg-white"
                  />
                </div>
              </div>
            ) : (
            <div className="flex flex-col h-full w-full">
              {/* Barra superior sticky com progresso de leitura */}
              <header className="relative shrink-0 z-20 flex items-center justify-between gap-2 px-3 sm:px-5 pt-[calc(0.5rem+var(--sai-top,env(safe-area-inset-top,0px)))] pb-2.5 bg-[#0D0D0D]/95 backdrop-blur-md border-b border-white/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Voltar"
                    className="w-12 h-12 sm:w-[52px] sm:h-[52px] shrink-0 flex items-center justify-center rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white active:scale-95 transition-all cursor-pointer"
                  >
                    {isDesktop ? (
                      <ChevronDown className="w-6 h-6" strokeWidth={2.4} />
                    ) : (
                      <ArrowLeft className="w-6 h-6" strokeWidth={2.4} />
                    )}
                  </button>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold text-primary uppercase tracking-wider truncate">
                      Blog • {post.tema}
                    </span>
                    {scrollProgress > 6 && (
                      <p className="text-xs sm:text-sm font-semibold text-white truncate">
                        {post.titulo}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="flex items-center bg-white/5 border border-white/10 rounded-xl overflow-hidden">
                    <AnimatePresence initial={false}>
                      {fontOpen && (
                        <motion.div
                          key="font-controls"
                          initial={{ width: 0, opacity: 0 }}
                          animate={{ width: "auto", opacity: 1 }}
                          exit={{ width: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="flex items-center overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={decFont}
                            aria-label="Diminuir fonte"
                            className="w-10 h-11 flex items-center justify-center text-white hover:bg-white/10"
                          >
                            <Minus className="w-4 h-4" strokeWidth={2.4} />
                          </button>
                          <span className="min-w-[40px] text-center text-[11px] font-bold tabular-nums text-zinc-200">
                            {fontSize}px
                          </span>
                          <button
                            type="button"
                            onClick={incFont}
                            aria-label="Aumentar fonte"
                            className="w-10 h-11 flex items-center justify-center text-white hover:bg-white/10"
                          >
                            <Plus className="w-4 h-4" strokeWidth={2.4} />
                          </button>
                          <div className="w-px h-5 bg-white/10" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <button
                      type="button"
                      onClick={() => setFontOpen((v) => !v)}
                      aria-label="Ajustar tamanho do texto"
                      aria-expanded={fontOpen}
                      className="w-11 h-11 flex items-center justify-center text-zinc-200 hover:bg-white/10 cursor-pointer"
                    >
                      <Type className="w-4 h-4" strokeWidth={2.4} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={toggleLike}
                    aria-label={liked ? "Descurtir" : "Curtir"}
                    aria-pressed={liked}
                    className={`w-11 h-11 flex items-center justify-center rounded-xl border transition-all cursor-pointer ${
                      liked
                        ? "bg-rose-500/20 border-rose-500/40 text-rose-400"
                        : "bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10"
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${liked ? "fill-current" : ""}`} strokeWidth={2.4} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setCommentsOpen(true)}
                    aria-label="Comentar"
                    className="w-11 h-11 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" strokeWidth={2.2} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShareOpen(true)}
                    aria-label="Compartilhar"
                    className="w-11 h-11 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" strokeWidth={2.2} />
                  </button>

                  {showGoTo && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate("/blog", { state: { postId: post.id } });
                      }}
                      aria-label="Ir para o Blog"
                      className="hidden sm:inline-flex items-center gap-1 h-11 px-3.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                      Ir para
                    </button>
                  )}
                </div>

                <div
                  className="absolute bottom-0 left-0 h-[2px] bg-primary transition-[width] duration-150"
                  style={{ width: `${scrollProgress}%` }}
                />
              </header>

              <div
                ref={scrollRef}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  const max = el.scrollHeight - el.clientHeight;
                  setScrollProgress(max > 0 ? Math.min(100, Math.round((el.scrollTop / max) * 100)) : 0);
                }}
                className="flex-1 overflow-y-auto px-4 sm:px-8 pt-5 pb-16"
              >
                <div className="mx-auto w-full max-w-[68ch] space-y-5">
                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
                    <BlogCoverImage
                      postId={post.id}
                      remoteUrl={blogHero(post.imagem_url)}
                      alt={post.titulo}
                      className="absolute inset-0 h-full w-full object-cover object-top bg-black"
                      decoding="async"
                      fetchPriority="high"
                    />
                    <FloatingCoverIcons seed={post.id.length + (post.titulo?.length || 0)} count={7} />
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-primary text-primary-foreground uppercase tracking-wide">
                        <BookOpen className="w-3 h-3" />
                        Blog
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-primary/15 text-primary text-[10px] font-bold">
                        {post.tema}
                      </span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl text-white leading-[1.18] font-bold tracking-tight">
                      {post.titulo}
                    </h2>
                    <p className="text-zinc-400 text-xs font-body flex items-center gap-3">
                      <span>{post.autor}</span>
                      <span className="w-1 h-1 rounded-full bg-zinc-600" />
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3 h-3" />
                        {post.tempo_leitura_min} min de leitura
                      </span>
                    </p>
                  </div>

                  <article
                    style={{ fontSize: `${fontSize}px` }}
                    className="
                      prose prose-sm md:prose-base max-w-none prose-invert font-body
                      prose-headings:font-display prose-headings:text-white prose-headings:mt-6 prose-headings:mb-3
                      prose-h2:text-xl prose-h3:text-lg
                      prose-p:text-zinc-200 prose-p:leading-[1.78] prose-p:my-4
                      prose-a:text-primary prose-a:no-underline hover:prose-a:underline
                      prose-strong:text-white
                      prose-blockquote:quotes-none
                      prose-p:before:content-none prose-p:after:content-none
                      prose-blockquote:before:content-none prose-blockquote:after:content-none
                      prose-q:before:content-none prose-q:after:content-none
                      prose-ul:my-4 prose-li:my-1.5
                    "
                  >
                  {sanitizedContent ? (
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm, remarkBreaks]}
                      components={{
                        table: ({ node, ...props }) => (
                          <div className="my-6 w-full overflow-x-auto rounded-2xl border border-primary/20 bg-card/70 shadow-lg backdrop-blur-md">
                            <table
                              className="w-full text-left text-xs md:text-sm border-collapse"
                              {...props}
                            />
                          </div>
                        ),
                        thead: ({ node, ...props }) => (
                          <thead
                            className="bg-primary/15 text-primary font-display font-bold border-b border-primary/20 uppercase tracking-wider text-[11px]"
                            {...props}
                          />
                        ),
                        th: ({ node, ...props }) => (
                          <th className="px-4 py-3 text-left font-bold" {...props} />
                        ),
                        td: ({ node, ...props }) => (
                          <td
                            className="px-4 py-3 border-b border-border/30 text-foreground/90 font-body leading-relaxed"
                            {...props}
                          />
                        ),
                        blockquote: ({ node, children, ...props }) => {
                          const callout = parseCallout(children);

                          if (callout) {
                            return (
                              <div
                                className={`my-6 rounded-2xl border ${callout.cardBorder} ${callout.cardBg} p-4 sm:p-5 shadow-md text-foreground/95 relative overflow-hidden not-italic`}
                              >
                                <div
                                  className={`absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b ${callout.accentGradient}`}
                                />
                                <div className="flex items-center gap-2 mb-2.5">
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase border shadow-sm ${callout.badgeBg} ${callout.badgeBorder} ${callout.badgeText}`}
                                  >
                                    {callout.icon}
                                    {callout.title}
                                  </span>
                                </div>
                                <div className="text-foreground/90 leading-[1.8] text-sm md:text-base font-body">
                                  {callout.cleanedChildren}
                                </div>
                              </div>
                            );
                          }

                          return (
                            <blockquote
                              className="my-6 rounded-2xl border-l-4 border-primary/70 bg-primary/[0.06] p-4 md:p-5 pl-12 shadow-sm text-foreground/95 relative not-italic"
                              {...props}
                            >
                              <Quote
                                className="absolute left-3.5 top-5 h-4 w-4 text-primary/70"
                                aria-hidden="true"
                              />
                              <div className="text-foreground/90 leading-[1.8] italic">
                                {children}
                              </div>
                            </blockquote>
                          );
                        },
                        pre: ({ node, ...props }) => (
                          <pre
                            className="my-6 p-4 md:p-5 rounded-2xl bg-zinc-950/90 border border-border/80 text-slate-100 font-mono text-xs md:text-sm overflow-x-auto shadow-xl leading-relaxed tracking-wide"
                            {...props}
                          />
                        ),
                        code: ({ node, inline, ...props }: any) =>
                          inline ? (
                            <code
                              className="px-1.5 py-0.5 rounded-md bg-secondary text-foreground font-mono text-xs font-semibold"
                              {...props}
                            />
                          ) : (
                            <code
                              className="text-slate-100 font-mono text-xs md:text-sm"
                              {...props}
                            />
                          ),
                        ul: ({ node, ...props }) => (
                          <ul
                            className="my-4 space-y-2.5 list-disc pl-6 text-foreground/90 leading-relaxed marker:text-primary"
                            {...props}
                          />
                        ),
                        ol: ({ node, ...props }) => (
                          <ol
                            className="my-4 space-y-2.5 list-decimal pl-6 text-foreground/90 leading-relaxed marker:text-primary font-medium"
                            {...props}
                          />
                        ),
                        li: ({ node, ...props }) => (
                          <li className="pl-1 text-foreground/90 leading-relaxed" {...props} />
                        ),
                        h2: ({ node, ...props }) => (
                          <h2
                            className="font-display text-xl md:text-2xl text-foreground font-bold tracking-tight mt-8 mb-3.5 border-b border-border/20 pb-2"
                            {...props}
                          />
                        ),
                        h3: ({ node, ...props }) => (
                          <h3
                            className="font-display text-lg md:text-xl text-foreground font-bold tracking-tight mt-6 mb-2 text-primary"
                            {...props}
                          />
                        ),
                        p: ({ node, ...props }) => (
                          <p className="text-foreground/90 leading-[1.8] my-4" {...props} />
                        ),
                        strong: ({ node, ...props }) => (
                          <strong className="font-semibold text-foreground" {...props} />
                        ),
                        hr: ({ node, ...props }) => (
                          <hr className="my-8 border-border/40" {...props} />
                        ),
                        img: ({ node, src, alt, ...props }: any) => (
                          <span className="block my-6">
                            <span className="relative block overflow-hidden rounded-2xl border border-border/60 bg-muted/30 shadow-md min-h-[160px] sm:min-h-[220px]">
                              <img
                                src={src}
                                alt={alt || "Ilustração do artigo"}
                                loading="eager"
                                decoding="async"
                                className="w-full h-auto object-cover max-h-[520px] transition-opacity duration-300"
                                {...props}
                              />
                            </span>
                          </span>
                        ),
                      }}
                    >
                      {sanitizedContent}
                    </ReactMarkdown>
                  ) : (
                    <div className="space-y-3 animate-pulse" aria-label="Carregando artigo">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div
                          key={i}
                          className="h-3 rounded bg-muted/60"
                          style={{ width: `${90 - (i % 4) * 12}%` }}
                        />
                      ))}
                    </div>
                  )}
                </article>

                  <div className="h-24" />
                </div>
              </div>
            </div>
            )}
          </motion.div>

          <ShareSheet
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            title={post.titulo}
            text={post.resumo}
            url={`${window.location.origin}/blog?post=${post.id}`}
          />

          <BlogPostComments
            postId={post.id}
            open={commentsOpen}
            onClose={() => setCommentsOpen(false)}
          />
        </>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return null;
  if (inline) return content;
  return createPortal(content, document.body);
}
