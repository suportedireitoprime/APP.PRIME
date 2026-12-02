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

/** Lista responsiva de Temas/Capítulos com capa retrato (padrão Audiobooks) + tipografia fina. */
export const AudioaulasCapitulosLista = React.memo(function AudioaulasCapitulosLista({
  capitulos,
  atualId,
  coverUrl,
  palette,
  subAbaEfetiva,
  onSelectCapitulo,
  mapaProgresso,
}: AudioaulasCapitulosListaProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3">
      {capitulos.map(([tema, lista], i) => {
        const contemAulaTocando = lista.some((a) => a.id === atualId);
        const { tituloLimpo } = decomporTituloCapitulo(tema);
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
              "group relative w-full flex items-center gap-3.5 p-3 rounded-2xl border text-left transition-all duration-200 cursor-pointer active:scale-[0.985] shadow-sm",
              contemAulaTocando
                ? "bg-secondary/70 border-primary/60"
                : "bg-card hover:bg-secondary/60 border-border/60",
            )}
          >
            {/* Capa retrato igual à lista de Audiobooks */}
            <div className="relative w-[68px] sm:w-[76px] aspect-[3/4.2] rounded-xl overflow-hidden bg-zinc-950 border border-white/10 shrink-0">
              <img
                src={coverUrl}
                alt={tituloLimpo || tema}
                loading={i < 6 ? "eager" : "lazy"}
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <span className="absolute bottom-1 left-1.5 text-[10px] font-mono font-medium text-white/95 drop-shadow">
                {numLabel}
              </span>
              {contemAulaTocando && (
                <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/70 flex items-center justify-center">
                  <EqualizadorAnimado cor={palette.primary} />
                </div>
              )}
              {concluido && !contemAulaTocando && (
                <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-500/90 flex items-center justify-center">
                  <Check className="w-3 h-3 text-white" strokeWidth={2.5} />
                </div>
              )}
            </div>

            {/* Título fino + metadados */}
            <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-normal text-muted-foreground">
                <span className="text-primary/90">
                  {subAbaEfetiva === "pecas" ? `Peça ${numLabel}` : `Tema ${numLabel}`}
                </span>
                <span>•</span>
                <span>
                  {totalCapAulas} {totalCapAulas === 1 ? "aula" : "aulas"}
                </span>
                <span className="ml-auto font-mono text-[10.5px]">
                  {aulasConcluidas}/{totalCapAulas}
                </span>
              </div>

              <h4 className="font-sans text-sm sm:text-[15px] font-normal text-white leading-snug line-clamp-2">
                {tituloLimpo || tema}
              </h4>

              {pctCapitulo > 0 && (
                <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden mt-0.5">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pctCapitulo}%`,
                      backgroundColor: concluido ? "#10b981" : palette.primary,
                    }}
                  />
                </div>
              )}
            </div>

            <ChevronRight className="w-4 h-4 text-white/35 group-hover:text-white/75 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>
        );
      })}
    </div>
  );
});
