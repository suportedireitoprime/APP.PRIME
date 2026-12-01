import React from "react";
import { Check, ChevronRight } from "lucide-react";
import { type AulaAudio } from "@/contexts/AudioaulasPlayerContext";
import { type ProgressoAulaItem } from "@/lib/audioaulaProgresso";
import { decomporTituloCapitulo } from "@/lib/audioaulasHelper";
import { EqualizadorAnimado } from "./audioaulasListaUtils";
import { haptic } from "@/lib/nativeHaptics";
import { cn } from "@/lib/utils";

export interface AudioaulasCapitulosListaProps {
  capitulos: [string, AulaAudio[]][];
  atualId: number | null;
  coverUrl: string;
  palette: { primary: string };
  subAbaEfetiva: "materias" | "pecas";
  onSelectCapitulo: (tema: string) => void;
  mapaProgresso: Record<number, ProgressoAulaItem>;
}

/** Lista responsiva minimalista de Temas/Capítulos de Áudio Aulas (tipografia fina, sem capas repetidas). */
export const AudioaulasCapitulosLista = React.memo(function AudioaulasCapitulosLista({
  capitulos,
  atualId,
  palette,
  subAbaEfetiva,
  onSelectCapitulo,
  mapaProgresso,
}: AudioaulasCapitulosListaProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3">
      {capitulos.map(([tema, lista], i) => {
        const contemAulaTocando = lista.some((a) => a.id === atualId);
        const { tituloLimpo, faixaArtigos } = decomporTituloCapitulo(tema);
        const aulasConcluidas = lista.filter((a) => mapaProgresso[a.id]?.concluida).length;
        const totalCapAulas = lista.length;
        const pctCapitulo =
          totalCapAulas > 0 ? Math.round((aulasConcluidas / totalCapAulas) * 100) : 0;
        const concluido = totalCapAulas > 0 && aulasConcluidas === totalCapAulas;
        const numLabel = String(i + 1).padStart(2, "0");

        return (
          <button
            key={tema}
            type="button"
            onClick={() => {
              haptic.selection();
              onSelectCapitulo(tema);
            }}
            className={cn(
              "group relative w-full min-h-[72px] flex items-center gap-3.5 p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 cursor-pointer active:scale-[0.985] overflow-hidden",
              contemAulaTocando
                ? "bg-[#161b26] border-primary/70 shadow-lg shadow-primary/10"
                : concluido
                  ? "bg-[#121915] border-emerald-500/35 hover:bg-[#152019]"
                  : "bg-[#141518]/90 border-white/10 hover:bg-[#191b22] hover:border-white/20 shadow-sm",
            )}
            style={{
              borderColor: contemAulaTocando ? palette.primary : undefined,
            }}
          >
            {/* Indicador lateral discreto */}
            <span
              className="w-1 self-stretch rounded-full shrink-0 opacity-80"
              style={{
                backgroundColor: concluido
                  ? "#10b981"
                  : contemAulaTocando
                    ? palette.primary
                    : `${palette.primary}66`,
              }}
            />

            {/* Badge Numérico Minimalista */}
            <div
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors",
                contemAulaTocando
                  ? "bg-primary/15 border-primary/50"
                  : concluido
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                    : "bg-[#1c1d22] border-white/10 text-zinc-300 group-hover:text-white",
              )}
            >
              {contemAulaTocando ? (
                <EqualizadorAnimado cor={palette.primary} />
              ) : concluido ? (
                <Check className="w-4 h-4 text-emerald-400" strokeWidth={2.5} />
              ) : (
                <span className="font-mono text-xs font-medium tracking-tight">{numLabel}</span>
              )}
            </div>

            {/* Informações do Tema (Tipografia Fina) */}
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-[10.5px] font-normal uppercase tracking-wider text-zinc-400">
                <span style={{ color: palette.primary }}>
                  {subAbaEfetiva === "pecas" ? `Peça ${numLabel}` : `Tema ${numLabel}`}
                </span>
                <span>•</span>
                <span>
                  {totalCapAulas} {totalCapAulas === 1 ? "aula" : "aulas"}
                </span>
                {faixaArtigos && (
                  <>
                    <span className="hidden sm:inline">•</span>
                    <span className="truncate hidden sm:inline">{faixaArtigos}</span>
                  </>
                )}
              </div>

              <h4 className="font-sans text-sm sm:text-[15px] font-normal text-zinc-100 leading-snug line-clamp-2 group-hover:text-white transition-colors">
                {tituloLimpo || tema}
              </h4>

              {/* Barra de Progresso Fina */}
              <div className="flex items-center gap-2 pt-0.5">
                <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pctCapitulo}%`,
                      backgroundColor: concluido ? "#10b981" : palette.primary,
                    }}
                  />
                </div>
                <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                  {aulasConcluidas}/{totalCapAulas}
                </span>
              </div>
            </div>

            <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>
        );
      })}
    </div>
  );
});
