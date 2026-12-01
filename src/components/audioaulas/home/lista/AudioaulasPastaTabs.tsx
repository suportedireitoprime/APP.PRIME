import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { haptic } from "@/lib/nativeHaptics";
import { cn } from "@/lib/utils";

export type OrdemAudioaulas = "crono" | "alpha" | "fav";

interface AudioaulasPastaTabsProps {
  ordemAulas: OrdemAudioaulas;
  onChangeOrdem: (ordem: OrdemAudioaulas) => void;
  accentColor: string;
}

const TABS: ReadonlyArray<{ id: OrdemAudioaulas; label: string }> = [
  { id: "crono", label: "Cronológica" },
  { id: "alpha", label: "Alfabética" },
  { id: "fav", label: "Favoritos" },
];

/** Abas 3D em formato de pasta para ordenação e favoritos das Áudio Aulas. */
export const AudioaulasPastaTabs = React.memo(function AudioaulasPastaTabs({
  ordemAulas,
  onChangeOrdem,
  accentColor,
}: AudioaulasPastaTabsProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <>
      <div className="flex w-full relative px-1 sm:px-2 h-11 sm:h-12 mt-3 items-end">
        {TABS.map((o, index) => {
          const ativo = ordemAulas === o.id;
          const zIndex = ativo ? 30 : 20 - index;
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                haptic.selection();
                onChangeOrdem(o.id);
              }}
              className={cn(
                "relative flex-1 flex justify-center items-center rounded-t-2xl transition-all duration-300 ease-out border-x border-t border-white/5 font-bold text-[9px] sm:text-[10px] uppercase tracking-wider cursor-pointer",
                ativo
                  ? "h-full bg-[#1A1A1A] text-white shadow-[0_-8px_20px_rgba(0,0,0,0.5)]"
                  : "h-[75%] bg-[#0A0A0A] text-muted-foreground hover:bg-[#121212] shadow-[inset_0_-4px_10px_rgba(0,0,0,0.8)] hover:text-white",
              )}
              style={{
                zIndex,
                marginLeft: index > 0 ? "-12px" : "0",
              }}
            >
              <div className="absolute inset-0 rounded-t-2xl overflow-hidden pointer-events-none">
                {ativo && (
                  <div className="absolute inset-0 bg-gradient-to-t from-transparent via-white/5 to-white/10 opacity-50" />
                )}
              </div>
              <span
                className={cn(
                  "relative z-10 transition-transform duration-300",
                  ativo ? "scale-105" : "scale-100",
                )}
                style={{ color: ativo ? accentColor : undefined }}
              >
                {o.label}
              </span>
              {ativo && (
                <motion.div
                  layoutId="activeFolderTabAudioaulas"
                  className="absolute inset-0 rounded-t-2xl border-x border-t pointer-events-none"
                  style={{
                    borderColor: `${accentColor}80`,
                    boxShadow: `inset 0 2px 10px ${accentColor}26`,
                  }}
                  initial={false}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: "spring", bounce: 0.2, duration: 0.5 }
                  }
                />
              )}
            </button>
          );
        })}
      </div>
      <div
        className="w-full h-px bg-[#1A1A1A] relative z-20"
        style={{ boxShadow: `0 -1px 0 ${accentColor}4D` }}
      />
    </>
  );
});
