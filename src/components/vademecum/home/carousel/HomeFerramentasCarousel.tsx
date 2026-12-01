import { memo, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PRIMARY_TOOLS } from '@/components/ferramentas/FerramentasPrimaryGrid';
import { DESKTOP_TOOLS_FLAT } from '@/config/desktopTools';
import HomeCenteredZoomCarousel, { type CenteredCarouselItem } from './HomeCenteredZoomCarousel';

/**
 * Carrossel centralizado com todas as funções da seção Ferramentas.
 */
const HomeFerramentasCarousel = () => {
  const navigate = useNavigate();

  const items = useMemo<CenteredCarouselItem[]>(() => {
    const seen = new Set<string>();
    const combined: CenteredCarouselItem[] = [];

    for (const tool of [...PRIMARY_TOOLS, ...DESKTOP_TOOLS_FLAT]) {
      if (seen.has(tool.id)) continue;
      seen.add(tool.id);
      combined.push({
        id: tool.id,
        label: tool.label,
        sublabel: tool.desc,
        route: tool.route,
        icon: tool.icon,
      });
    }

    return combined;
  }, []);

  return (
    <HomeCenteredZoomCarousel
      title="FERRAMENTAS"
      items={items}
      sectionTrack="ferramentas"
      actionLabel="Ver todas"
      onAction={() => navigate('/ferramentas')}
    />
  );
};

export default memo(HomeFerramentasCarousel);
