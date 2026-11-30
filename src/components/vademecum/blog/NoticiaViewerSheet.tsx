import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  X,
  Clock,
  ExternalLink,
  Share2,
  MessageCircle,
  Heart,
  Type,
  Plus,
  Minus,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useIsDesktop } from '@/hooks/use-desktop';
import { newsImg } from '@/lib/cdnImg';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { type Noticia, fetchNoticiaConteudo } from '@/services/noticiasService';
import { useFavoritoNoticia } from '@/hooks/useNoticiaTracking';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useBodyScrollLock, resetBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { haptic } from '@/lib/nativeHaptics';

const NoticiaComentarios = lazy(() => import('@/components/vademecum/blog/NoticiaComentarios'));
const ShareSheet = lazy(() => import('@/components/vademecum/sheets/ShareSheet'));

function cleanMd(md: string): string {
  if (!md) return '';
  let out = md;
  out = out.replace(/!\[[^\]]*\]\([^)]+\)/g, '');
  out = out.replace(/<img[^>]*>/gi, '');
  out = out.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  out = out.replace(/\[Leia Mais /g, '\n\n[Leia Mais ');
  return out.trim();
}

interface Props {
  noticia: Noticia | null;
  onClose: () => void;
}

export default function NoticiaViewerSheet({ noticia, onClose }: Props) {
  const mountedAt = useRef(0);
  useEffect(() => {
    if (noticia) mountedAt.current = Date.now();
  }, [!!noticia]);

  const handleExplicitClose = () => {
    haptic.light();
    resetBodyScrollLock();
    onClose();
  };
  const handleBackdropClose = () => {
    if (Date.now() - mountedAt.current < 400) return;
    handleExplicitClose();
  };
  useBodyScrollLock(!!noticia);
  useEscapeKey(!!noticia, handleExplicitClose);
  const isDesktop = useIsDesktop();
  const [comentariosOpen, setComentariosOpen] = useState(false);
  const [comentariosCount, setComentariosCount] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [fontSize, setFontSize] = useState(17);
  const [fontOpen, setFontOpen] = useState(false);
  const [fullMd, setFullMd] = useState<string | null>(null);
  const [loadingMd, setLoadingMd] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const incFont = () => {
    haptic.selection();
    setFontSize((s) => Math.min(24, s + 2));
  };
  const decFont = () => {
    haptic.selection();
    setFontSize((s) => Math.max(14, s - 2));
  };
  const { fav, toggle: toggleFav } = useFavoritoNoticia(noticia?.id ?? null);

  const bodyText = useMemo(
    () =>
      cleanMd(
        fullMd ||
          noticia?.conteudo_md ||
          noticia?.conteudo ||
          noticia?.resumo ||
          'Conteúdo não disponível.',
      ),
    [fullMd, noticia],
  );

  const readMinutes = useMemo(() => {
    const words = bodyText.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
  }, [bodyText]);

  useEffect(() => {
    if (noticia && scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
      setScrollProgress(0);
    }
    setFullMd(noticia?.conteudo_md ?? null);
  }, [noticia?.id]);

  // Carrega conteúdo completo sob demanda quando o sheet abre sem conteudo_md
  useEffect(() => {
    if (!noticia) return;
    if (noticia.conteudo_md && noticia.conteudo_md.length > 0) {
      setFullMd(noticia.conteudo_md);
      return;
    }
    let cancelled = false;
    setLoadingMd(true);
    fetchNoticiaConteudo(noticia.id)
      .then((md) => {
        if (cancelled) return;
        if (md) setFullMd(md);
      })
      .finally(() => { if (!cancelled) setLoadingMd(false); });
    return () => { cancelled = true; };
  }, [noticia?.id]);

  useEffect(() => {
    if (!noticia) {
      setComentariosCount(0);
      return;
    }
    (async () => {
      const { count } = await supabase
        .from('noticias_comentarios')
        .select('*', { count: 'exact', head: true })
        .eq('noticia_ref', noticia.id);
      setComentariosCount(count || 0);
    })();
  }, [noticia]);

  return createPortal(
    <AnimatePresence>
      {noticia && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-black/85"
            onClick={handleBackdropClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={noticia.titulo}
            initial={isDesktop ? { opacity: 0, scale: 0.98 } : { y: '100%' }}
            animate={isDesktop ? { opacity: 1, scale: 1 } : { y: 0 }}
            exit={isDesktop ? { opacity: 0, scale: 0.98 } : { y: '100%' }}
            transition={{ duration: 0.24, ease: [0.22, 0.61, 0.36, 1] }}
            className={
              isDesktop
                ? 'fixed z-50 inset-x-0 mx-auto top-[3vh] bottom-[3vh] bg-[#0D0D0D] border border-white/10 rounded-3xl flex flex-col w-[900px] max-w-[92vw] shadow-2xl overflow-hidden'
                : 'fixed inset-0 z-50 bg-[#0D0D0D] flex flex-col overflow-hidden pb-[var(--sai-bottom,env(safe-area-inset-bottom,0px))]'
            }
          >
            {/* Barra superior sticky com progresso de leitura */}
            <header className="relative shrink-0 z-20 flex items-center justify-between gap-2 px-3 sm:px-5 pt-[calc(0.5rem+var(--sai-top,env(safe-area-inset-top,0px)))] pb-2.5 bg-[#0D0D0D]/95 backdrop-blur-md border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={handleExplicitClose}
                  aria-label="Fechar notícia"
                  className="w-12 h-12 sm:w-[52px] sm:h-[52px] shrink-0 flex items-center justify-center rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white active:scale-95 transition-all cursor-pointer"
                >
                  {isDesktop ? (
                    <X className="w-6 h-6" strokeWidth={2.4} />
                  ) : (
                    <ArrowLeft className="w-6 h-6" strokeWidth={2.4} />
                  )}
                </button>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold text-primary uppercase tracking-wider truncate">
                    {noticia.fonte === 'gran_oab'
                      ? 'GRAN OAB'
                      : noticia.fonte === 'gran_concursos'
                        ? 'GRAN CONCURSOS'
                        : 'MIGALHAS'}
                    {noticia.categoria ? ` • ${noticia.categoria}` : ''}
                  </span>
                  {scrollProgress > 6 && (
                    <p className="text-xs sm:text-sm font-semibold text-white truncate">
                      {noticia.titulo}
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
                        animate={{ width: 'auto', opacity: 1 }}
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
                    onClick={() => {
                      haptic.selection();
                      setFontOpen((v) => !v);
                    }}
                    aria-label="Ajustar tamanho do texto"
                    aria-expanded={fontOpen}
                    className="w-11 h-11 flex items-center justify-center text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    <Type className="w-4 h-4" strokeWidth={2.4} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    toggleFav();
                  }}
                  aria-label={fav ? 'Desfavoritar' : 'Favoritar'}
                  aria-pressed={fav}
                  className={`w-11 h-11 flex items-center justify-center rounded-xl border transition-all cursor-pointer ${
                    fav
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                      : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} strokeWidth={2.4} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setComentariosOpen(true);
                  }}
                  aria-label="Comentários"
                  className="relative w-11 h-11 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-zinc-200 hover:bg-white/10 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" strokeWidth={2.2} />
                  {comentariosCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
                      {comentariosCount > 99 ? '99+' : comentariosCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    haptic.selection();
                    setShareOpen(true);
                  }}
                  aria-label="Compartilhar"
                  className="w-11 h-11 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-zinc-200 hover:bg-white/10 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" strokeWidth={2.2} />
                </button>
              </div>

              {/* Barra de progresso de leitura */}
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
                {noticia.imagem_url && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/10 bg-zinc-900">
                    <img
                      src={newsImg(noticia.imagem_url, 1200)}
                      alt={noticia.titulo}
                      className="h-full w-full object-cover"
                      decoding="async"
                      fetchPriority="high"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}

                <div className="space-y-2.5">
                  <h2 className="font-display text-2xl sm:text-3xl text-white leading-[1.18] font-bold tracking-tight">
                    {noticia.titulo}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400 font-body">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-zinc-500" />
                      {new Date(noticia.data_publicacao).toLocaleDateString('pt-BR')} ·{' '}
                      {new Date(noticia.data_publicacao).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span className="text-zinc-600">•</span>
                    <span>~{readMinutes} min de leitura</span>
                  </div>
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
                    prose-blockquote:border-l-4 prose-blockquote:border-primary prose-blockquote:bg-primary/10 prose-blockquote:py-2 prose-blockquote:px-4 prose-blockquote:rounded-r-xl
                    prose-ul:my-4 prose-li:my-1.5
                    prose-img:hidden
                  "
                >
                  {loadingMd && !fullMd ? (
                    <div className="space-y-4 py-4 animate-pulse">
                      <div className="h-4 bg-zinc-800 rounded w-full" />
                      <div className="h-4 bg-zinc-800 rounded w-11/12" />
                      <div className="h-4 bg-zinc-800 rounded w-full" />
                      <div className="h-4 bg-zinc-800 rounded w-5/6" />
                      <div className="h-4 bg-zinc-800 rounded w-4/5" />
                    </div>
                  ) : (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{bodyText}</ReactMarkdown>
                  )}
                </article>

                {noticia.link && (
                  <div className="pt-4 border-t border-white/10">
                    <a
                      href={noticia.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        haptic.selection();
                        toast('Abrindo notícia original', { description: 'Você vai sair do app.' });
                      }}
                      className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-lg hover:brightness-110 transition-all"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Ler matéria original na íntegra
                    </a>
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          {shareOpen && (
            <Suspense fallback={null}>
              <ShareSheet
                open={shareOpen}
                onClose={() => setShareOpen(false)}
                title={noticia.titulo}
                text={noticia.resumo}
                url={noticia.link}
              />
            </Suspense>
          )}

          <AnimatePresence>
            {comentariosOpen && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="fixed inset-0 z-[60] bg-black/50"
                  onClick={() => setComentariosOpen(false)}
                />
                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
                  className={
                    isDesktop
                      ? 'fixed z-[60] bottom-0 left-0 right-0 mx-auto bg-card border border-border rounded-t-2xl flex flex-col w-[600px] max-h-[80vh] shadow-2xl'
                      : 'fixed inset-x-0 bottom-0 z-[60] mx-auto w-full md:max-w-[640px] rounded-t-3xl bg-card border-t border-border md:border-x flex flex-col max-h-[80vh]'
                  }
                >
                  <div className="flex items-center justify-between px-5 pt-3 pb-2">
                    <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
                    <button
                      onClick={() => setComentariosOpen(false)}
                      className="w-9 h-9 flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg"
                    >
                      <X className="w-4 h-4" strokeWidth={2.5} />
                    </button>
                  </div>
                  <div className="px-5 pb-2">
                    <h3 className="font-display text-lg text-foreground flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 text-primary" />
                      Comentários
                      {comentariosCount > 0 && (
                        <span className="text-xs text-muted-foreground font-body font-normal">
                          ({comentariosCount})
                        </span>
                      )}
                    </h3>
                  </div>
                  <div className="flex-1 overflow-y-auto px-5 pb-8">
                    <Suspense fallback={null}>
                      <NoticiaComentarios
                        noticiaRef={noticia.id}
                        onCountChange={setComentariosCount}
                      />
                    </Suspense>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}
