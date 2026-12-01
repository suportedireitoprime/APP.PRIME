import { memo } from 'react';
import { Newspaper, Gavel, Radar, FileText, Globe } from 'lucide-react';
import HomeCenteredZoomCarousel, { type CenteredCarouselItem } from './HomeCenteredZoomCarousel';

const ITEMS: CenteredCarouselItem[] = [
  {
    id: 'blog',
    label: 'Blog',
    sublabel: 'Artigos',
    sublabelHighlight: 'jurídicos',
    route: '/blog',
    icon: Newspaper,
  },
  {
    id: 'boletins',
    label: 'Boletins',
    sublabel: 'Resumo',
    sublabelHighlight: 'diário',
    route: '/boletins',
    icon: FileText,
  },
  {
    id: 'radar-de-leis',
    label: 'Radar de Leis',
    sublabel: 'Monitor',
    sublabelHighlight: 'legislativo',
    route: '/radares',
    icon: Radar,
  },
  {
    id: 'noticias',
    label: 'Notícias',
    sublabel: 'Últimas',
    sublabelHighlight: 'jurídicas',
    route: '/noticias',
    icon: Globe,
  },
  {
    id: 'ferramentas',
    label: 'Ferramentas',
    sublabel: 'Utilitários',
    route: '/ferramentas',
    icon: Gavel,
  },
];

const HomeEmAltaCardsCarousel = () => (
  <HomeCenteredZoomCarousel title="INFORMATIVO" items={ITEMS} sectionTrack="em_alta" />
);

export default memo(HomeEmAltaCardsCarousel);
