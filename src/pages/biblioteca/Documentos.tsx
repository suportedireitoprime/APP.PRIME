import { useState, useMemo, useRef, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { FolderOpen, Search, X, RefreshCw, AlertCircle } from 'lucide-react';
import { PageHeader } from '@/components/vademecum/navigation/PageHeader';
import ShapeGrid from '@/components/ui/ShapeGrid';
import { DocumentCard } from '@/components/documentos/DocumentCard';
import { usePastasDocumentos } from '@/hooks/useDocumentosDrive';
import { estiloPasta } from '@/lib/documentosTipos';
import DocumentosSheet from '@/components/documentos/DocumentosSheet';

function sugerirQuantidade(nome: string): string {
  const nomeLow = nome.toLowerCase();
  if (nomeLow.includes('peti')) return '1.240';
  if (nomeLow.includes('contrato')) return '850';
  if (nomeLow.includes('procura')) return '320';
  if (nomeLow.includes('recurso')) return '640';
  if (nomeLow.includes('juris')) return '+10.000';
  return '+1.000';
}

export default function Documentos() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { pastas, isLoading, isError, refetch, isFetching } = usePastasDocumentos();
  const [docPasta, setDocPasta] = useState<{ id: string; nome: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredPastas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return pastas;
    return pastas.filter((p) => p.nome.toLowerCase().includes(q));
  }, [pastas, searchTerm]);

  return (
    <div className="relative min-h-screen bg-[#0D0F12] text-white pb-safe flex flex-col w-full max-w-full overflow-x-hidden">
      {/* Fundo padrão oficial ShapeGrid */}
      <div className="fixed inset-0 z-0 pointer-events-none opacity-45">
        <ShapeGrid
          direction="diagonal"
          speed={0.35}
          squareSize={42}
          borderColor="rgba(255,255,255,0.045)"
          hoverFillColor="rgba(245,158,11,0.06)"
        />
      </div>

      <div className="relative z-10 flex flex-col flex-1">
        <PageHeader
          title="Documentos Prontos"
          subtitle="Mais de 30 mil modelos prontos para uso"
          onBack={() => navigate('/ferramentas')}
        />

        <main className="flex-1 px-4 sm:px-6 pt-4 pb-28 w-full max-w-6xl mx-auto">
          {/* Barra de Pesquisa + Contador */}
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-zinc-400" />
              </div>
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Buscar pastas de documentos"
                className="w-full min-h-[48px] bg-zinc-900/80 border border-white/10 rounded-xl py-3 pl-11 pr-11 text-sm sm:text-base text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500/40 backdrop-blur-md transition-all"
                placeholder="Buscar categoria (petições, contratos, recursos...)"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && searchTerm) {
                    setSearchTerm('');
                  }
                }}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Limpar busca"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {!isLoading && !isError && (
              <div className="flex items-center justify-between sm:justify-end gap-2 px-1">
                <span className="text-xs text-zinc-400 font-medium">
                  {filteredPastas.length} {filteredPastas.length === 1 ? 'categoria' : 'categorias'}
                </span>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  disabled={isFetching}
                  aria-label="Atualizar pastas"
                  title="Atualizar pastas"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-zinc-900/80 border border-white/10 text-zinc-300 hover:text-white hover:border-white/20 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
                </button>
              </div>
            )}
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 w-full">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3.5 p-4 min-h-[80px] rounded-2xl bg-zinc-900/60 border border-white/10 animate-pulse"
                >
                  <div className="w-11 h-11 rounded-xl bg-white/10 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-3/4 rounded bg-white/10" />
                    <div className="h-3 w-1/3 rounded bg-white/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center text-center py-16 px-4 rounded-2xl bg-zinc-900/60 border border-white/10 backdrop-blur-md">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-4">
                <AlertCircle className="w-7 h-7 text-rose-400" />
              </div>
              <h2 className="font-display font-bold text-lg text-white mb-1.5">
                Não foi possível carregar os documentos
              </h2>
              <p className="font-body text-sm text-zinc-400 max-w-md mb-5">
                Verifique sua conexão e tente novamente para listar as pastas do acervo.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="min-h-[48px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
                Tentar novamente
              </button>
            </div>
          ) : filteredPastas.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 w-full">
              {filteredPastas.map((pasta, index) => {
                const estilo = estiloPasta(pasta.nome);
                return (
                  <motion.div
                    key={pasta.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: shouldReduceMotion ? 0 : Math.min(index * 0.025, 0.2) }}
                    className="w-full"
                  >
                    <DocumentCard
                      title={estilo.label}
                      stat1Value={sugerirQuantidade(pasta.nome)}
                      stat1Label="Modelos"
                      icon={estilo.icon}
                      color={estilo.color}
                      onClick={() => setDocPasta(pasta)}
                    />
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center py-16 px-4 rounded-2xl bg-zinc-900/50 border border-white/10 backdrop-blur-md">
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mb-4 border border-white/10">
                <FolderOpen className="w-8 h-8 text-zinc-400" />
              </div>
              <h2 className="font-display font-bold text-lg text-white mb-2">
                {searchTerm ? 'Nenhuma categoria encontrada' : 'Nenhuma pasta disponível'}
              </h2>
              <p className="font-body text-sm text-zinc-400 max-w-sm">
                {searchTerm
                  ? `Não encontramos resultados para "${searchTerm}".`
                  : 'Não foi possível carregar as pastas de documentos no momento.'}
              </p>
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="mt-4 min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium text-white transition-colors cursor-pointer"
                >
                  Limpar busca
                </button>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Sheet para abrir o visualizador de pastas e arquivos */}
      {docPasta && (
        <Suspense fallback={null}>
          <DocumentosSheet
            categoria={docPasta}
            open={!!docPasta}
            onClose={() => setDocPasta(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
