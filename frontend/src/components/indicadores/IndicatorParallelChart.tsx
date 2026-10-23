import { ParallelData } from '@/lib/custom-indicator-engine';
import { IndicatorAggregation, IndicatorField, formatIndicatorValue, CHART_PALETTE } from '@/types/customIndicator';

interface Props {
  data: ParallelData;
  aggregation: IndicatorAggregation;
  height?: number;
  // Override de formatação por campo (catálogo). Fallback = legado.
  formatValue?: (f: string, v: number) => string;
}

const MARGIN = { top: 28, right: 40, bottom: 24, left: 40 };
const VIEW_WIDTH = 560;

function truncateLabel(label: string, max = 16): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

// Sem componente pronto no Recharts pra coordenadas paralelas — SVG na mão. Cada eixo
// normaliza de forma INDEPENDENTE (min/max do próprio campo): é o padrão do gráfico, compara
// a FORMA entre linhas (onde cada uma sobe/desce relativo às outras), não a escala absoluta
// entre eixos de unidades diferentes (R$, %, meses, horas...).
export function IndicatorParallelChart({ data, aggregation, height, formatValue }: Props) {
  const fval = formatValue ?? ((f: string, v: number) => formatIndicatorValue(aggregation, f as IndicatorField, v));
  if (data.axes.length === 0 || data.lines.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
        Nenhum dado no filtro escolhido
      </div>
    );
  }

  const h = height ?? 240;
  const plotWidth = VIEW_WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = h - MARGIN.top - MARGIN.bottom;
  const axisX = (i: number) => (data.axes.length === 1 ? MARGIN.left + plotWidth / 2 : MARGIN.left + (plotWidth * i) / (data.axes.length - 1));
  // Eixo do meio ancora centralizado no texto; nas pontas isso estoura a viewBox (metade do
  // texto sai pra fora), então ancora pra dentro (start na 1ª, end na última).
  const anchorFor = (i: number): 'start' | 'middle' | 'end' => (i === 0 ? 'start' : i === data.axes.length - 1 ? 'end' : 'middle');

  const ranges = data.axes.map(axis => {
    const values = data.lines.map(l => l.values[axis.field] ?? 0);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return { min, max: max === min ? min + 1 : max };
  });
  const yFor = (axisIdx: number, value: number) => {
    const { min, max } = ranges[axisIdx];
    const t = (value - min) / (max - min);
    return MARGIN.top + plotHeight - t * plotHeight;
  };

  return (
    <div>
      <svg viewBox={`0 0 ${VIEW_WIDTH} ${h}`} width="100%" height={h}>
        {data.axes.map((axis, i) => (
          <g key={axis.field}>
            <line x1={axisX(i)} y1={MARGIN.top} x2={axisX(i)} y2={MARGIN.top + plotHeight} stroke="hsl(var(--border))" strokeWidth={1} />
            <text x={axisX(i)} y={MARGIN.top - 12} textAnchor={anchorFor(i)} fontSize={9.5} fill="hsl(var(--muted-foreground))">
              <title>{axis.label}</title>
              {truncateLabel(axis.label)}
            </text>
            <text x={axisX(i)} y={MARGIN.top - 2} textAnchor={anchorFor(i)} fontSize={9} fill="hsl(var(--muted-foreground))">
              {fval(axis.field, ranges[i].max)}
            </text>
            <text x={axisX(i)} y={MARGIN.top + plotHeight + 13} textAnchor={anchorFor(i)} fontSize={9} fill="hsl(var(--muted-foreground))">
              {fval(axis.field, ranges[i].min)}
            </text>
          </g>
        ))}
        {data.lines.map((line, li) => {
          const points = data.axes.map((axis, i) => `${axisX(i)},${yFor(i, line.values[axis.field] ?? 0)}`).join(' ');
          const color = CHART_PALETTE[li % CHART_PALETTE.length];
          return (
            <polyline key={line.key} points={points} fill="none" stroke={color} strokeWidth={1.75} strokeOpacity={0.85} strokeLinejoin="round">
              <title>{line.label}</title>
            </polyline>
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 justify-center">
        {data.lines.map((line, i) => (
          <span key={line.key} className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: CHART_PALETTE[i % CHART_PALETTE.length] }} />
            {line.label}
          </span>
        ))}
      </div>
      {data.truncated.shown < data.truncated.total && (
        <p className="text-[10px] text-muted-foreground text-center mt-1">
          Exibindo {data.truncated.shown} de {data.truncated.total} grupos
        </p>
      )}
    </div>
  );
}
