import React, { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, NotebookPen, AlertTriangle, ChevronRight } from 'lucide-react';
import { haptic } from '@/lib/nativeHaptics';

import type { QuickActionType } from '@/components/vademecum/sheets/VadeMecumQuickActionSheet';

interface VadeMecumQuickActionsProps {
  onSelectQuickAction?: (action: QuickActionType) => void;
}

const VadeMecumQuickActions: React.FC<VadeMecumQuickActionsProps> = ({ onSelectQuickAction }) => {
  const navigate = useNavigate();

  const handleAction = (action: QuickActionType, fallbackRoute: string) => {
    haptic.selection();
    if (onSelectQuickAction) {
      onSelectQuickAction(action);
    } else {
      navigate(fallbackRoute);
    }
  };

  const items = [
    {
      label: 'Favoritos',
      ariaLabel: 'Abrir Favoritos',
      icon: Bookmark,
      onClick: () => handleAction('favoritos', '/vade-mecum/favoritos'),
    },
    {
      label: 'Anotações',
      ariaLabel: 'Abrir Anotações',
      icon: NotebookPen,
      onClick: () => handleAction('anotacoes', '/vade-mecum/anotacoes'),
    },
    {
      label: 'Novidades',
      ariaLabel: 'Abrir Novidades',
      icon: AlertTriangle,
      onClick: () => {
        haptic.selection();
        window.dispatchEvent(new CustomEvent('vademecum:abrir-sheet', { detail: 'novidades' }));
      },
    },
  ];

  return (
    <div className="relative z-10 grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-black/60">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            aria-label={item.ariaLabel}
            className="group min-h-[52px] sm:min-h-[58px] py-3.5 sm:py-4 px-1.5 sm:px-3 flex items-center justify-center gap-1 sm:gap-1.5 text-[11px] sm:text-[13px] font-bold tracking-tight text-white/85 hover:text-white hover:bg-emerald-600/25 active:bg-emerald-600/35 transition-colors cursor-pointer min-w-0 touch-manipulation"
          >
            <Icon className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 text-emerald-300" strokeWidth={2} />
            <span className="truncate">{item.label}</span>
            <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-white/40 group-hover:text-white/80 group-hover:translate-x-0.5 transition-all" />
          </button>
        );
      })}
    </div>
  );
};


export default memo(VadeMecumQuickActions);
