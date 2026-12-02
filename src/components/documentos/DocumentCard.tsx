import { LucideIcon, ChevronRight, FileText } from 'lucide-react';
import { haptic } from '@/lib/nativeHaptics';

interface DocumentCardProps {
  title: string;
  stat1Value: string;
  stat1Label?: string;
  icon?: LucideIcon;
  color?: string;
  onClick?: () => void;
}

export const DocumentCard = ({
  title,
  stat1Value,
  stat1Label,
  icon: Icon = FileText,
  color = '#F59E0B',
  onClick,
}: DocumentCardProps) => {
  const handleClick = () => {
    try { haptic.selection(); } catch {}
    onClick?.();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="group flex items-center gap-3.5 p-4 min-h-[80px] rounded-2xl bg-zinc-900/75 hover:bg-zinc-900/95 border border-white/10 hover:border-white/20 backdrop-blur-md transition-all active:scale-[0.985] text-left w-full cursor-pointer shadow-sm"
    >
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border border-white/10 transition-transform group-hover:scale-105"
        style={{ backgroundColor: `${color}18` }}
      >
        <Icon className="w-5 h-5" style={{ color }} strokeWidth={1.75} />
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-display text-[15px] font-semibold text-white leading-snug line-clamp-2">
          {title}
        </p>
        <p className="font-body text-xs text-zinc-400 mt-0.5">
          {stat1Value} {stat1Label}
        </p>
      </div>

      <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
    </button>
  );
};
