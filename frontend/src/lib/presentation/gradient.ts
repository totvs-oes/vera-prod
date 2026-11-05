// Gradiente linear de 2 cores para preenchimento de elementos. Funciona nos dois caminhos de
// render: CSS (retângulo/elipse, fundo de texto) via `cssGradient`, e SVG (formas poligonais,
// linha) via `svgGradientCoords` + um <linearGradient>.
import type { Gradient } from '@/types/presentation';

// String CSS: `linear-gradient(<angle>deg, <from>, <to>)`.
export const cssGradient = (g: Gradient): string => `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`;

// Converte o ângulo CSS (0 = para cima, 90 = para a direita) em coordenadas de um <linearGradient>
// SVG em objectBoundingBox (0..1). Mantém a mesma direção visual do CSS.
export function svgGradientCoords(angle: number): { x1: number; y1: number; x2: number; y2: number } {
  const r = (angle * Math.PI) / 180, s = Math.sin(r), c = Math.cos(r);
  return { x1: 0.5 - s * 0.5, y1: 0.5 + c * 0.5, x2: 0.5 + s * 0.5, y2: 0.5 - c * 0.5 };
}

// Presets curados (from, to, ângulo 135° = diagonal ↘).
export const GRADIENT_PRESETS: { label: string; grad: Gradient }[] = [
  { label: 'Aqua-lima', grad: { from: '#2BC4DE', to: '#CDEB45', angle: 135 } },
  { label: 'Oceano', grad: { from: '#38BDF8', to: '#1D4ED8', angle: 135 } },
  { label: 'Céu', grad: { from: '#60A5FA', to: '#22D3EE', angle: 135 } },
  { label: 'Floresta', grad: { from: '#34D399', to: '#059669', angle: 135 } },
  { label: 'Roxo', grad: { from: '#A78BFA', to: '#7C3AED', angle: 135 } },
  { label: 'Rosa', grad: { from: '#FB7185', to: '#DB2777', angle: 135 } },
  { label: 'Pôr do sol', grad: { from: '#F59E0B', to: '#EF4444', angle: 135 } },
  { label: 'Fogo', grad: { from: '#F97316', to: '#DC2626', angle: 135 } },
  { label: 'Dourado', grad: { from: '#FDE68A', to: '#F59E0B', angle: 135 } },
  { label: 'Grafite', grad: { from: '#475569', to: '#0F172A', angle: 135 } },
];
