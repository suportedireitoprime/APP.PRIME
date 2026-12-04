import { Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import { useIsDesktop } from '@/hooks/use-desktop';
import { lazyWithRetry } from '@/utils/lazyWithRetry';

const IndexDesktop = lazyWithRetry(() => import('./IndexDesktop'));
const IndexMobile = lazyWithRetry(() => import('./IndexMobile'));
const PromoStartupBanner = lazyWithRetry(() =>
  import('@/components/subscription/PromoStartupBanner').then((m) => ({ default: m.PromoStartupBanner })),
);

const IndexFallback = () => (
  <div className="min-h-dvh bg-[#0D0D0D] px-4 pt-12 pb-24 space-y-5">
    <div className="h-44 w-full rounded-2xl bg-[#16181D] animate-pulse" />
    <div className="grid grid-cols-2 gap-3">
      <div className="h-24 rounded-xl bg-[#16181D] animate-pulse" />
      <div className="h-24 rounded-xl bg-[#16181D] animate-pulse" />
    </div>
    <div className="h-32 w-full rounded-2xl bg-[#16181D] animate-pulse" />
  </div>
);

const Index = () => {
  const isDesktop = useIsDesktop();
  const location = useLocation();
  const isHomeRoute = location.pathname === '/';

  return (
    <>
      <Suspense fallback={<IndexFallback />}>
        {isDesktop ? <IndexDesktop /> : <IndexMobile />}
      </Suspense>
      {isHomeRoute && (
        <Suspense fallback={null}>
          <PromoStartupBanner />
        </Suspense>
      )}
    </>
  );
};

export default Index;
