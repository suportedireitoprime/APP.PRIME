import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Heart,
  MessageSquare,
  Send,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AnimacaoHomeItem, AnimacaoItem } from '@/data/animacoesTypes';
import { formatAnimacaoTitulo } from '@/data/animacoesTypes';
import type { AnimacaoComentario, AnimacaoStats } from '@/hooks/useAnimacoesInteracoes';
import { haptic } from '@/lib/nativeHaptics';
import { resetGlobalScroll } from '@/lib/scrollUtils';

interface AnimacoesPlayerProps {
  ativa: AnimacaoHomeItem;
  ativaDetalhe: AnimacaoItem | null;
  proximaDaArea: AnimacaoHomeItem | null;
  activeStats?: AnimacaoStats;
  comentarios: AnimacaoComentario[];
  loadingComentarios: boolean;
  enviandoComentario: boolean;
  userId: string | null;
  onAvaliar: (slug: string, nota: number) => Promise<void> | void;
  onToggleFavorito: (slug: string) => Promise<void> | void;
  onEnviarComentario: (slug: string, texto: string) => Promise<boolean>;
  onExcluirComentario: (id: string, slug: string) => Promise<void> | void;
}

function formatarDataCurta(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const AnimacoesPlayer: React.FC<AnimacoesPlayerProps> = ({
  ativa,
  ativaDetalhe,
  proximaDaArea,
  activeStats,
  comentarios,
  loadingComentarios,
  enviandoComentario,
  userId,
  onAvaliar,
  onToggleFavorito,
  onEnviarComentario,
  onExcluirComentario,
}) => {
  const navigate = useNavigate();
  const [hoverNota, setHoverNota] = useState<number | null>(null);
  const [novoComentario, setNovoComentario] = useState('');
  const [iframeHeight, setIframeHeight] = useState<number | null>(null);

  useEffect(() => {
    setIframeHeight(null);
    setHoverNota(null);
  }, [ativa.slug]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data && e.data.type === 'animacao-resize' && typeof e.data.height === 'number') {
        setIframeHeight(Math.max(580, Math.ceil(e.data.height)));
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const notaExibida = hoverNota ?? activeStats?.minhaNota ?? 0;

  const handleEnviarComentario = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onEnviarComentario(ativa.slug, novoComentario);
    if (ok) setNovoComentario('');
  };

  const handleCompartilhar = async () => {
    haptic.selection();
    const url = window.location.href;
    const titulo = formatAnimacaoTitulo(ativa.tituloHtml || ativa.titulo);
    if (navigator.share) {
      try {
        await navigator.share({
          title: titulo,
          text: `Confira esta animação jurídica: ${titulo}`,
          url,
        });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link da animação copiado!');
    } catch {
      toast.info('Copie a URL do navegador para compartilhar.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
      {/* Coluna do Player */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col items-center w-full space-y-3">
        <div className="relative w-full max-w-[560px] mx-auto overflow-hidden bg-[#0b1220] sm:rounded-2xl sm:border sm:border-zinc-800">
          {ativaDetalhe?.htmlR2Url ? (
            <iframe
              key={ativa.slug}
              src={`${ativaDetalhe.htmlR2Url}?v=6`}
              title={formatAnimacaoTitulo(ativa.tituloHtml || ativa.titulo)}
              allow="autoplay; fullscreen"
              scrolling="no"
              style={iframeHeight ? { height: `${iframeHeight}px` } : undefined}
              className="w-full h-[calc(100vw*1.92+175px)] min-h-[760px] sm:h-[980px] lg:h-[1040px] border-0 block overflow-hidden bg-[#0b1220]"
            />
          ) : (
            <div className="w-full h-[580px] flex items-center justify-center text-xs text-zinc-400">
              Carregando animação...
            </div>
          )}
        </div>

        {/* Barra de Avaliação (1-5), Favoritar e Compartilhar */}
        <div className="w-full max-w-[560px] mx-auto px-3 sm:px-0">
          <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 block">
                  Avalie esta animação (1 a 5)
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((estrela) => {
                    const preenchida = estrela <= notaExibida;
                    return (
                      <button
                        key={estrela}
                        type="button"
                        onMouseEnter={() => setHoverNota(estrela)}
                        onMouseLeave={() => setHoverNota(null)}
                        onClick={() => void onAvaliar(ativa.slug, estrela)}
                        aria-label={`Avaliar com ${estrela} ${estrela === 1 ? 'estrela' : 'estrelas'}`}
                        className="w-10 h-10 rounded-xl hover:bg-white/5 flex items-center justify-center transition-transform active:scale-90"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            preenchida
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-zinc-600 hover:text-amber-300'
                          }`}
                        />
                      </button>
                    );
                  })}
                  <span className="ml-2 text-xs text-zinc-300 font-semibold">
                    {activeStats?.media ? `${activeStats.media.toFixed(1)} ★` : 'Sem votos'}
                    {activeStats?.totalVotos
                      ? ` · ${activeStats.totalVotos} voto${activeStats.totalVotos > 1 ? 's' : ''}`
                      : ''}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void onToggleFavorito(ativa.slug)}
                  aria-label={activeStats?.favoritada ? 'Remover dos favoritos' : 'Favoritar animação'}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all active:scale-95 ${
                    activeStats?.favoritada
                      ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                      : 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-200'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${activeStats?.favoritada ? 'fill-rose-400 text-rose-400' : ''}`}
                  />
                  <span>{activeStats?.favoritada ? 'Favoritada' : 'Favoritar'}</span>
                  {activeStats && activeStats.totalFavoritos > 0 && (
                    <span className="text-[11px] opacity-80">({activeStats.totalFavoritos})</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleCompartilhar()}
                  aria-label="Compartilhar animação"
                  className="min-h-[44px] w-11 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 flex items-center justify-center transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {proximaDaArea && (
            <button
              type="button"
              onClick={() => {
                haptic.selection();
                resetGlobalScroll();
                navigate(`/animacoes/${proximaDaArea.slug}`);
              }}
              className="mt-3 w-full flex items-center gap-3 p-3 rounded-2xl bg-zinc-900/90 hover:bg-zinc-800/90 border border-zinc-800 hover:border-zinc-700 text-left transition-colors group"
            >
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  Próxima em {proximaDaArea.categoria}
                </span>
                <p className="text-sm font-semibold text-white truncate">
                  {formatAnimacaoTitulo(proximaDaArea.tituloHtml || proximaDaArea.titulo)}
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Coluna de Comentários */}
      <div className="lg:col-span-6 xl:col-span-7 px-3 sm:px-0 space-y-4">
        <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-4 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-bold text-white">
              Comentários ({comentarios.length})
            </h2>
          </div>

          <form onSubmit={handleEnviarComentario} className="flex gap-2">
            <input
              type="text"
              value={novoComentario}
              onChange={(e) => setNovoComentario(e.target.value)}
              placeholder="Escreva um comentário ou dúvida sobre este caso..."
              className="flex-1 h-11 px-3.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-400/60"
            />
            <button
              type="submit"
              disabled={enviandoComentario || !novoComentario.trim()}
              aria-label="Enviar comentário"
              className="h-11 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </form>

          {loadingComentarios ? (
            <div className="text-xs text-zinc-400 py-4 text-center">Carregando comentários...</div>
          ) : comentarios.length === 0 ? (
            <div className="text-xs text-zinc-500 py-6 text-center">
              Nenhum comentário ainda. Seja o primeiro a comentar!
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {comentarios.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">
                      {c.autor_nome || 'Estudante'}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-zinc-500">
                        {formatarDataCurta(c.created_at)}
                      </span>
                      {userId && c.user_id === userId && (
                        <button
                          type="button"
                          onClick={() => void onExcluirComentario(c.id, ativa.slug)}
                          aria-label="Excluir comentário"
                          className="text-zinc-500 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">
                    {c.texto}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
