import { BoxPlotData } from '@/lib/custom-indicator-engine';
import { IndicatorField, formatIndicatorValue } from '@/types/customIndicator';

interface Props {
  data: BoxPlotData;
  field: string;
  height?: number;
  // Override de formatação (catálogo). Fallback = formato por unidade do campo legado.
  formatValue?: (f: string, v: number) => string;
}

const MARGIN = { top: 12, right: 16, bottom: 30, left: 60 };
const VIEW_WIDTH = 560;
const BOX_COLOR = 'hsl(var(--primary))';

function truncateLabel(label: string, max = 12): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

// Formatação não depende da Agregação da config (que fica escondida pro box plot, já que não
// existe "soma"/"média" aqui — a distribuição inteira é mostrada) — 'avg' é só um valor
// hardcoded que faz formatIndicatorValue cair no formato por unidade do campo (moeda/%/etc.).
// Box plot na mão (Recharts não tem um pronto) — uma escala Y compartilhada entre todas as
// caixas (é a mesma grandeza em todo grupo, ao contrário de coordenadas paralelas onde cada
// eixo é um campo diferente e por isso normaliza independente).
export function IndicatorBoxPlotChart({ data, field, height, formatValue }: Props) {
  // Formatação não depende da Agregação (box plot mostra a distribuição) — 'avg' só faz o
  // legado cair no formato por unidade do campo. Catálogo passa seu próprio formatValue.
  const fmt = (f: string, v: number) => (formatValue ? formatValue(f, v) : formatIndicatorValue('avg', f as IndicatorField, v));
  if (data.boxes.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
        Nenhum dado no filtro escolhido
      </div>
    );
  }

  const h = height ?? 240;
  const plotWidth = VIEW_WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = h - MARGIN.top - MARGIN.bottom;
  const n = data.boxes.length;
  const slot = plotWidth / n;
  const boxWidth = Math.min(slot * 0.5, 46);

  const yMin = Math.min(...data.boxes.map(b => b.min));
  const yMax = Math.max(...data.boxes.map(b => b.max));
  const domainMin = yMin;
  const domainMax = yMax === yMin ? yMin + 1 : yMax;
  const yFor = (v: number) => MARGIN.top + plotHeight - ((v - domainMin) / (domainMax - domainMin)) * plotHeight;

  return (
    <div>
      <svg viewBox={`0 0 ${VIEW_WIDTH} ${h}`} width="100%" height={h}>
        <line x1={MARGIN.left} y1={MARGIN.top} x2={MARGIN.left} y2={MARGIN.top + plotHeight} stroke="hsl(var(--border))" strokeWidth={1} />
        {[domainMax, (domainMax + domainMin) / 2, domainMin].map((v, i) => (
          <text key={i} x={MARGIN.left - 6} y={yFor(v) + 3} textAnchor="end" fontSize={9} fill="hsl(var(--muted-foreground))">
            {fmt(field, v)}
          </text>
        ))}
        {data.boxes.map((b, i) => {
          const cx = MARGIN.left + slot * i + slot / 2;
          const boxTop = yFor(b.q3);
          const boxHeight = Math.max(yFor(b.q1) - boxTop, 1);
          return (
            <g key={b.key}>
              <line x1={cx} y1={yFor(b.min)} x2={cx} y2={yFor(b.max)} stroke={BOX_COLOR} strokeWidth={1} />
              <line x1={cx - boxWidth / 2} y1={yFor(b.min)} x2={cx + boxWidth / 2} y2={yFor(b.min)} stroke={BOX_COLOR} strokeWidth={1} />
              <line x1={cx - boxWidth / 2} y1={yFor(b.max)} x2={cx + boxWidth / 2} y2={yFor(b.max)} stroke={BOX_COLOR} strokeWidth={1} />
              <rect x={cx - boxWidth / 2} y={boxTop} width={boxWidth} height={boxHeight} fill={BOX_COLOR} fillOpacity={0.18} stroke={BOX_COLOR} strokeWidth={1.25} />
              <line x1={cx - boxWidth / 2} y1={yFor(b.median)} x2={cx + boxWidth / 2} y2={yFor(b.median)} stroke={BOX_COLOR} strokeWidth={2} />
              <title>{`${b.label}\nMín: ${fmt(field, b.min)}\nQ1: ${fmt(field, b.q1)}\nMediana: ${fmt(field, b.median)}\nQ3: ${fmt(field, b.q3)}\nMáx: ${fmt(field, b.max)}\nn=${b.count}`}</title>
              <text x={cx} y={MARGIN.top + plotHeight + 14} textAnchor="middle" fontSize={9.5} fill="hsl(var(--muted-foreground))">
                {truncateLabel(b.label)}
              </text>
            </g>
          );
        })}
      </svg>
      {data.truncated.shown < data.truncated.total && (
        <p className="text-[10px] text-muted-foreground text-center mt-1">
          Exibindo {data.truncated.shown} de {data.truncated.total} grupos
        </p>
      )}
    </div>
  );
}
