// Catálogo de formas do bloco "Forma". rect/ellipse são desenhados via CSS (caixa); as demais são
// polígonos SVG (preenchem a caixa). Pontos no espaço 0..100 (esticados ao tamanho do bloco).

export type ShapeKind =
  | 'rect' | 'ellipse' | 'triangle' | 'rightTriangle' | 'diamond'
  | 'pentagon' | 'hexagon' | 'star' | 'arrow' | 'chevron' | 'parallelogram';

export const POLY_POINTS: Partial<Record<ShapeKind, string>> = {
  triangle: '50,0 100,100 0,100',
  rightTriangle: '0,0 0,100 100,100',
  diamond: '50,0 100,50 50,100 0,50',
  pentagon: '50,0 100,38 82,100 18,100 0,38',
  hexagon: '25,0 75,0 100,50 75,100 25,100 0,50',
  star: '50,2 61,35 97,35 68,57 79,91 50,70 21,91 32,57 3,35 39,35',
  arrow: '0,35 60,35 60,15 100,50 60,85 60,65 0,65',
  chevron: '0,0 55,0 100,50 55,100 0,100 45,50',
  parallelogram: '25,0 100,0 75,100 0,100',
};

export const isPolyShape = (k?: string): boolean => !!k && k in POLY_POINTS;

export const SHAPES: { kind: ShapeKind; label: string }[] = [
  { kind: 'rect', label: 'Retângulo' },
  { kind: 'ellipse', label: 'Elipse' },
  { kind: 'triangle', label: 'Triângulo' },
  { kind: 'rightTriangle', label: 'Triângulo retângulo' },
  { kind: 'diamond', label: 'Losango' },
  { kind: 'pentagon', label: 'Pentágono' },
  { kind: 'hexagon', label: 'Hexágono' },
  { kind: 'star', label: 'Estrela' },
  { kind: 'arrow', label: 'Seta' },
  { kind: 'chevron', label: 'Chevron' },
  { kind: 'parallelogram', label: 'Paralelogramo' },
];
