import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Clapperboard, Star, Trophy } from 'lucide-react';
import type { AnimacaoHomeItem } from '@/data/animacoesTypes';
import { formatAnimacaoTitulo, formatAreaCurta } from '@/data/animacoesTypes';
import type { AnimacaoRankingEntry } from '@/hooks/useAnimacoesInteracoes';
import { haptic } from '@/lib/nativeHaptics';

interface AnimacoesRankingProps {
  ranking: AnimacaoRankingEntry[];
  catalogBySlug: Record<string, AnimacaoHomeItem>;
}

export const AnimacoesRanking: React.FC<AnimacoesRankingProps> = ({
  ranking,
  catalogBySlug,
}) => {
  const navigate = useNavigate();
  const top3 = ranking.slice(0, 3);

  if (top3.length === 0) return null;

  return (
    <section className="space-y-2.5">
      <div className="flex items-center gap-2">
        <Trophy className="w-3.5 h-3.5 text-amber-400" />
        <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400">
          Mais bem avaliadas
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {top3.map((entry, idx) => {
          const item = catalogBySlug[entry.slug];
          if (!item) return null;
          return (
            <button
              key={item.slug}
              type="button"
              onClick={() => {
                haptic.selection();
                navigate(`/animacoes/${item.slug}`);
              }}
              className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#141416] hover:bg-[#1A1A1E] border border-white/10 hover:border-white/20 text-left transition-colors cursor-pointer"
            >
              {item.capaThumbR2Url || item.capaR2Url ? (
                <img
                  src={item.capaThumbR2Url || item.capaR2Url || ''}
                  alt={formatAnimacaoTitulo(item.tituloHtml || item.titulo)}
                  width={48}
                  height={68}
                  loading="eager"
                  decoding="async"
                  className="w-11 h-[62px] rounded-lg object-cover shrink-0 border border-white/10"
                />
              ) : (
                <div className="w-11 h-[62px] rounded-lg bg-zinc-900 border border-white/10 flex items-center justify-center shrink-0">
                  <Clapperboard className="w-4 h-4 text-zinc-500" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  #{idx + 1} · {formatAreaCurta(item.categoria)}
                </span>
                <p className="text-xs sm:text-sm font-semibold text-white truncate">
                  {formatAnimacaoTitulo(item.tituloHtml || item.titulo)}
                </p>
                <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                  <span className="flex items-center gap-1 text-amber-400 font-medium">
                    <Star className="w-3 h-3 fill-amber-400" />
                    {entry.media > 0 ? entry.media.toFixed(1) : '0.0'}
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span>{entry.totalVotos} votos</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
