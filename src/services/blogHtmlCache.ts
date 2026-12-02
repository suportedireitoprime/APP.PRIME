import { get, set } from 'idb-keyval';

const HTML_IDB_PREFIX = 'blog_html_v1_';
const MD_IDB_PREFIX = 'blog_md_v1_';

const htmlMemoryCache = new Map<string, string>();
const inflightHtml = new Map<string, Promise<string | null>>();

const mdMemoryCache = new Map<string, string>();

const LAYOUT_FIX_STYLE = `<style id="dp-blog-layout-fix">
  html, body { max-width: 100% !important; overflow-x: clip !important; }
  .shell { box-sizing: border-box !important; width: 100% !important; }
  .capa-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .capa-grid > *, .capa-txt, .player-wrap, .player, .stage {
    min-width: 0 !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .capa .player-wrap { width: 100% !important; margin: 0 auto !important; }
  .stage svg { max-width: 100% !important; display: block; }
  @media (max-width: 820px) {
    .capa-grid { grid-template-columns: minmax(0, 1fr) !important; }
    .shell {
      padding-left: max(16px, env(safe-area-inset-left, 0px)) !important;
      padding-right: max(16px, env(safe-area-inset-right, 0px)) !important;
    }
  }
</style>`;

/**
 * Injeta CSS corretivo de margem direita/responsividade e <base> para assets relativos.
 */
export function enhanceBlogArticleHtml(rawHtml: string, sourceUrl: string): string {
  if (!rawHtml) return rawHtml;
  let html = rawHtml;

  if (!html.includes('dp-blog-layout-fix')) {
    const baseHref = sourceUrl.replace(/[^/]*$/, '');
    const baseTag = /<base\s/i.test(html) ? '' : `<base href="${baseHref}" />`;
    const injection = `${baseTag}\n${LAYOUT_FIX_STYLE}`;
    if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `${injection}\n</head>`);
    } else if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/<head([^>]*)>/i, `<head$1>\n${injection}`);
    } else {
      html = `${injection}\n${html}`;
    }
  }

  return html;
}

/**
 * Leitura síncrona (0ms) do HTML já aquecido em memória.
 */
export function getCachedBlogHtmlSync(url?: string | null): string | null {
  if (!url) return null;
  return htmlMemoryCache.get(url) ?? null;
}

/**
 * Busca o HTML do artigo priorizando: Memória -> IndexedDB -> Rede (com deduplicação).
 */
export async function getBlogHtml(url?: string | null): Promise<string | null> {
  if (!url) return null;

  const mem = htmlMemoryCache.get(url);
  if (mem) return mem;

  const pending = inflightHtml.get(url);
  if (pending) return pending;

  const task = (async () => {
    try {
      try {
        const stored = await get<string>(`${HTML_IDB_PREFIX}${url}`);
        if (stored && typeof stored === 'string') {
          const enhanced = enhanceBlogArticleHtml(stored, url);
          htmlMemoryCache.set(url, enhanced);
          return enhanced;
        }
      } catch {
        // IndexedDB indisponível — segue para rede
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return null;
      }

      const res = await fetch(url, { cache: 'force-cache' });
      if (!res.ok) return null;

      const text = await res.text();
      if (!text) return null;

      const enhanced = enhanceBlogArticleHtml(text, url);
      htmlMemoryCache.set(url, enhanced);
      void set(`${HTML_IDB_PREFIX}${url}`, enhanced).catch(() => {});
      return enhanced;
    } catch {
      return null;
    } finally {
      inflightHtml.delete(url);
    }
  })();

  inflightHtml.set(url, task);
  return task;
}

/**
 * Pré-aquece um artigo HTML em segundo plano (sem bloquear a UI).
 */
export function prefetchBlogHtml(url?: string | null): void {
  if (!url || htmlMemoryCache.has(url) || inflightHtml.has(url)) return;
  const conn = typeof navigator !== 'undefined' ? (navigator as any).connection : null;
  if (conn?.saveData) return;
  void getBlogHtml(url);
}

/**
 * Pré-aquece uma lista de URLs em idle, com concorrência baixa para não competir com a UI.
 */
export function prefetchBlogHtmlBatch(urls: Array<string | null | undefined>, maxCount = 6): void {
  const conn = typeof navigator !== 'undefined' ? (navigator as any).connection : null;
  if (conn?.saveData) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const targets = urls
    .filter((u): u is string => !!u && !htmlMemoryCache.has(u))
    .slice(0, maxCount);

  if (targets.length === 0) return;

  const runSequentially = async () => {
    for (const url of targets) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) break;
      await getBlogHtml(url);
    }
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    (window as any).requestIdleCallback(() => void runSequentially(), { timeout: 3000 });
  } else {
    setTimeout(() => void runSequentially(), 400);
  }
}

/* ---------- Cache leve de Markdown por post.id ---------- */

export function getCachedBlogMarkdownSync(postId?: string | null): string | null {
  if (!postId) return null;
  return mdMemoryCache.get(postId) ?? null;
}

export function setBlogMarkdownCache(postId: string, md: string): void {
  if (!postId || !md) return;
  mdMemoryCache.set(postId, md);
  void set(`${MD_IDB_PREFIX}${postId}`, md).catch(() => {});
}

export async function getBlogMarkdownFromIdb(postId: string): Promise<string | null> {
  const mem = mdMemoryCache.get(postId);
  if (mem) return mem;
  try {
    const stored = await get<string>(`${MD_IDB_PREFIX}${postId}`);
    if (stored && typeof stored === 'string') {
      mdMemoryCache.set(postId, stored);
      return stored;
    }
  } catch {
    // ignore
  }
  return null;
}
