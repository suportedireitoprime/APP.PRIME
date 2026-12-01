import React, { memo } from 'react';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ModificationInfo } from '../artigoConstants';

interface ArtigoTabsNavigationProps {
  modificationInfo?: ModificationInfo | null;
}

export const ArtigoTabsNavigation = memo(function ArtigoTabsNavigation({
  modificationInfo,
}: ArtigoTabsNavigationProps) {
  if (modificationInfo) {
    return (
      <div className="sticky top-0 z-30 bg-[#0f0f0f]/92 backdrop-blur-md px-4 sm:px-6 py-1.5 border-b border-white/[0.05]">
        <TabsList className="bg-secondary/60 rounded-xl h-10 grid grid-cols-2 w-full p-1">
          <TabsTrigger
            value="artigo"
            className="rounded-lg text-xs sm:text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-3 py-1.5"
          >
            Artigo
          </TabsTrigger>
          <TabsTrigger
            value="explicacao"
            className="rounded-lg text-xs sm:text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-3 py-1.5"
          >
            Explicação
          </TabsTrigger>
        </TabsList>
      </div>
    );
  }

  return (
    <div className="sticky top-0 z-30 bg-[#0f0f0f]/92 backdrop-blur-md px-4 sm:px-6 py-1.5 border-b border-white/[0.05]">
      <TabsList className="bg-secondary/60 rounded-xl h-10 grid grid-cols-4 w-full p-1">
        <TabsTrigger
          value="artigo"
          className="rounded-lg text-xs sm:text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-2 sm:px-3 py-1.5"
        >
          Artigo
        </TabsTrigger>
        <TabsTrigger
          value="explicacao"
          className="rounded-lg text-xs sm:text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-2 sm:px-3 py-1.5"
        >
          Explicação
        </TabsTrigger>
        <TabsTrigger
          value="exemplo"
          className="rounded-lg text-xs sm:text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-2 sm:px-3 py-1.5"
        >
          Exemplo
        </TabsTrigger>
        <TabsTrigger
          value="termos"
          className="rounded-lg text-xs sm:text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-2 sm:px-3 py-1.5"
        >
          <span className="hidden sm:inline">Termos Jurídicos</span>
          <span className="sm:hidden">Termos</span>
        </TabsTrigger>
      </TabsList>
    </div>
  );
});
