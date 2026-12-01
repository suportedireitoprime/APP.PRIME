import React, { memo, useState, useMemo, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, ChevronRight } from 'lucide-react';
import { useBlogPostsCache } from '@/hooks/useBlogPostsCache';
import type { BlogPost } from '@/data/blogPosts';
import { blogThumb } from '@/lib/blogImg';
import { haptic } from '@/lib/nativeHaptics';
import blogRomaCover from '@/assets/blog/blog-roma-antiga-cover.webp';
import HomeSectionHeader from './HomeSectionHeader';

const BlogPostSheet = lazy(() => import('@/components/vademecum/blog/BlogPostSheet'));

const HomeBlogList: React.FC = () => {
  const navigate = useNavigate();
  const { posts } = useBlogPostsCache();
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);

  const featuredPosts = useMemo(() => (posts || []).slice(0, 4), [posts]);

  if (featuredPosts.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <HomeSectionHeader
        title="ARTIGOS EXPLICATIVOS"
        subtitle="Artigos com animação narrada e leitura interativa"
        actionLabel="Ver todos"
        onAction={() => {
          haptic.selection();
          navigate('/blog');
        }}
      />

      <div className="flex flex-col gap-2.5">
        {featuredPosts.map((post, idx) => (
          <button
            key={post.id}
            type="button"
            onClick={() => {
              haptic.selection();
              setSelectedPost(post);
            }}
            data-track="home_blog_click"
            data-blog-id={post.id}
            className="group w-full flex items-center gap-3 p-2.5 rounded-2xl bg-[#141416]/95 hover:bg-[#1A1A1E] border border-white/10 hover:border-sky-400/35 transition-all active:scale-[0.99] text-left cursor-pointer shadow-md shadow-black/30"
          >
            <div className="relative w-14 h-16 shrink-0 rounded-xl overflow-hidden bg-zinc-900 border border-white/10">
              <img
                src={post.imagem_thumb_url || blogThumb(post.imagem_url, 320)}
                alt={post.titulo}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = blogRomaCover;
                }}
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md bg-sky-500/15 border border-sky-400/25 text-[10px] font-bold font-mono text-sky-300 tabular-nums">
                  {idx + 1}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                  <Clock className="w-3 h-3 text-sky-400" />
                  {post.tempo_leitura_min || 8} min
                </span>
              </div>
              <p className="font-serif font-bold text-sm text-white leading-snug line-clamp-2 group-hover:text-sky-300 transition-colors">
                {post.titulo}
              </p>
            </div>

            <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-sky-300 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>

      {selectedPost && (
        <Suspense fallback={null}>
          <BlogPostSheet post={selectedPost} onClose={() => setSelectedPost(null)} />
        </Suspense>
      )}
    </section>
  );
};

export default memo(HomeBlogList);
