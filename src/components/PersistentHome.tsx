import { useLocation } from "react-router-dom";
import { useLayoutEffect, Suspense } from "react";
import Index from "@/pages/Index";
import { resetGlobalScroll } from "@/lib/scrollUtils";

const HomeSkeletonFallback = () => (
  <div className="min-h-dvh bg-[#0D0D0D] px-4 pt-12 pb-24 space-y-5">
    <div className="h-44 w-full rounded-2xl bg-[#16181D] animate-pulse" />
    <div className="grid grid-cols-2 gap-3">
      <div className="h-24 rounded-xl bg-[#16181D] animate-pulse" />
      <div className="h-24 rounded-xl bg-[#16181D] animate-pulse" />
    </div>
    <div className="h-32 w-full rounded-2xl bg-[#16181D] animate-pulse" />
  </div>
);

const HEAVY_GPU_PATHS = new Set([
  "/admin/laboratorio",
  "/admin-laboratorio",
]);

/**
 * Mantém a Home montada em memória o tempo todo, alternando `display: block` / `none`
 * conforme a rota atual (engenharia do VACATIO-APP).
 * Ao navegar de volta (POP), o navegador reexibe instantaneamente o DOM já pintado na GPU
 * a 0ms, sem remount, sem re-fetch e sem reflows de layout ou transições que atrasam a pintura.
 *
 * Em rotas 3D pesadas (WebGL / Three.js), mantém `display: none` para liberar a VRAM.
 */
const PersistentHome = () => {
  const location = useLocation();

  // Ao sair da Home (ou alternar rotas), zera imediatamente o scroll do documento antes do paint
  useLayoutEffect(() => {
    if (location.pathname !== "/") {
      resetGlobalScroll();
    }
  }, [location.pathname]);

  // Se o usuário acabou de se cadastrar, a triagem vai assumir a tela.
  // Esconde a Home proativamente para evitar piscar antes do redirecionamento.
  const justSignedUp = typeof window !== 'undefined' && window.sessionStorage.getItem('just_signed_up') === '1';
  if (justSignedUp) return null;

  const publicPaths = new Set([
    "/auth",
    "/landing",
    "/privacidade",
    "/termos",
    "/excluir-conta",
    "/suporte-publico",
    "/reset-password",
    "/onboarding",
  ]);
  const isPublic =
    publicPaths.has(location.pathname) ||
    location.pathname.startsWith("/desktop-link/");

  if (isPublic) return null;

  // Em rotas com Three.js / WebGL pesado, libera a VRAM do compositor mantendo o estado React
  const isHeavyGpuRoute = HEAVY_GPU_PATHS.has(location.pathname);

  if (isHeavyGpuRoute) {
    return (
      <div
        className="persistent-home-root"
        style={{ display: "none" }}
        aria-hidden="true"
      >
        <Suspense fallback={null}>
          <Index />
        </Suspense>
      </div>
    );
  }

  const visible = location.pathname === "/";

  return (
    <div
      className="persistent-home-root"
      style={{ display: visible ? "block" : "none" }}
      aria-hidden={!visible}
    >
      <Suspense fallback={<HomeSkeletonFallback />}>
        <Index />
      </Suspense>
    </div>
  );
};

export default PersistentHome;
