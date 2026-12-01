import React from 'react';

interface ShapeGridProps {
  direction?: 'right' | 'left' | 'up' | 'down' | 'diagonal';
  speed?: number;
  borderColor?: string;
  squareSize?: number;
  hoverFillColor?: string;
  shape?: 'square' | 'circle' | 'hexagon' | 'triangle';
  hoverTrailAmount?: number;
  active?: boolean;
  className?: string;
}

/**
 * Mantido como componente nulo para preservar compatibilidade de imports
 * enquanto todas as telas utilizam o fundo escuro sólido (#0D0D0D) igual ao Início.
 */
export const ShapeGrid: React.FC<ShapeGridProps> = () => null;

export default ShapeGrid;
