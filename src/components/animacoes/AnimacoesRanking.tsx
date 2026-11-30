import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Clapperboard, Star, Trophy } from 'lucide-react';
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
        <Trophy className="w-4 h-4 text-red-500" />
        <h2 className="text-xs sm:text-sm font-bold uppercase tracking-widest text-red-400">
          Ranking de Avaliações
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
              className="flex items-center gap-3 p-3 rounded-2xl bg-zinc-900/90 hover:bg-zinc-800/90 border border-zinc-800 hover:border-zinc-700 text-left transition-colors cursor-pointer"
            >
              {item.capaThumbR2Url || item.capaR2Url ? (
                <img
                  src={item.capaThumbR2Url || item.capaR2Url || ''}
                  alt={formatAnimacaoTitulo(item.tituloHtml || item.titulo)}
                  width={88}
                  height={126}
                  loading="eager"
                  decoding="async"
                  className="w-12 h-[68px] rounded-lg object-cover shadow-md shadow-black/60 shrink-0 border border-white/15"
                />
              ) : (
                <div className="w-12 h-[68px] rounded-lg bg-zinc-900 border border-white/10 flex items-center justify-center shrink-0">
                  <Clapperboard className="w-5 h-5 text-red-500" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                  #{idx + 1} Lugar · {formatAreaCurta(item.categoria)}
                </span>
                <p className="text-xs sm:text-sm font-bold text-white truncate">
                  {formatAnimacaoTitulo(item.tituloHtml || item.titulo)}
                </p>
                <div className="flex items-center gap-2.5 text-[11px] text-zinc-400 mt-0.5">
                  <span className="flex items-center gap-1 text-amber-400 font-semibold">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    {entry.media > 0 ? entry.media.toFixed(1) : '0.0'} ({entry.totalVotos})
                  </span>
                  <span>{entry.totalFavoritos} ♥</span>
                  <span className="text-sky-400 font-medium">{entry.totalComentarios} coment.</span>
                </div>
              </div>

              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 shadow-md ${
                  idx === 0
                    ? 'bg-gradient-to-br from-amber-300 to-yellow-500 text-zinc-950'
                    : idx === 1
                      ? 'bg-gradient-to-br from-zinc-200 to-slate-400 text-zinc-950'
                      : 'bg-gradient-to-br from-amber-600 to-orange-800 text-white'
                }`}
              >
                <Award className="w-5 h-5" />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
