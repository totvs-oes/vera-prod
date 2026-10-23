import { SlopeData } from '@/lib/custom-indicator-engine';
import { IndicatorAggregation, IndicatorField, FIELD_LABELS, formatIndicatorValue } from '@/types/customIndicator';

interface Props {
  data: SlopeData;
  aggregation: IndicatorAggregation;
  fieldA: string;
  fieldB: string;
  height?: number;
  fieldLabel?: (f: string) => string;
  formatValue?: (f: string, v: number) => string;
}

const MARGIN = { top: 24, right: 96, bottom: 24, left: 96 };
const VIEW_WIDTH = 480;

function truncateLabel(label: string, max = 14): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

// Slope chart clássico: dois eixos verticais (Ponto A/Ponto B), uma linha por grupo ligando os
// dois valores — cor por direção (subiu/caiu), não por categoria, porque o que importa aqui é
// o movimento, não "de quem" é cada linha (isso já está no rótulo ao lado do ponto).
export function IndicatorSlopeChart({ data, aggregation, fieldA, fieldB, height, fieldLabel, formatValue }: Props) {
  const flabel = fieldLabel ?? ((f: string) => FIELD_LABELS[f as IndicatorField] ?? f);
  const fval = formatValue ?? ((f: string, v: number) => formatIndicatorValue(aggregation, f as IndicatorField, v));
  if (data.points.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
        Nenhum dado no filtro escolhido
      </div>
    );
  }

  const h = height ?? 240;
  const plotHeight = h - MARGIN.top - MARGIN.bottom;
  const xLeft = MARGIN.left;
  const xRight = VIEW_WIDTH - MARGIN.right;

  const allValues = data.points.flatMap(p => [p.a, p.b]);
  const min = Math.min(...allValues);
  const max = Math.max(...allValues);
  const domainMax = max === min ? min + 1 : max;
  const yFor = (v: number) => MARGIN.top + plotHeight - ((v - min) / (domainMax - min)) * plotHeight;

  return (
    <div>
      <svg viewBox={`0 0 ${VIEW_WIDTH} ${h}`} width="100%" height={h}>
        <line x1={xLeft} y1={MARGIN.top} x2={xLeft} y2={MARGIN.top + plotHeight} stroke="hsl(var(--border))" strokeWidth={1} />
        <line x1={xRight} y1={MARGIN.top} x2={xRight} y2={MARGIN.top + plotHeight} stroke="hsl(var(--border))" strokeWidth={1} />
        <text x={xLeft} y={MARGIN.top - 10} textAnchor="middle" fontSize={10} fontWeight={600} fill="hsl(var(--foreground))">
          {flabel(fieldA)}
        </text>
        <text x={xRight} y={MARGIN.top - 10} textAnchor="middle" fontSize={10} fontWeight={600} fill="hsl(var(--foreground))">
          {flabel(fieldB)}
        </text>
        {data.points.map(p => {
          const color = p.b > p.a ? 'hsl(var(--success))' : p.b < p.a ? 'hsl(var(--destructive))' : 'hsl(var(--muted-foreground))';
          const ya = yFor(p.a);
          const yb = yFor(p.b);
          return (
            <g key={p.key}>
              <line x1={xLeft} y1={ya} x2={xRight} y2={yb} stroke={color} strokeWidth={1.75} strokeOpacity={0.85}>
                <title>{`${p.label}: ${fval(fieldA, p.a)} → ${fval(fieldB, p.b)}`}</title>
              </line>
              <circle cx={xLeft} cy={ya} r={2.5} fill={color} />
              <circle cx={xRight} cy={yb} r={2.5} fill={color} />
              <text x={xLeft - 8} y={ya + 3} textAnchor="end" fontSize={9} fill="hsl(var(--muted-foreground))">
                {truncateLabel(p.label)} · {fval(fieldA, p.a)}
              </text>
              <text x={xRight + 8} y={yb + 3} textAnchor="start" fontSize={9} fill="hsl(var(--muted-foreground))">
                {fval(fieldB, p.b)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="flex items-center justify-center gap-4 mt-1">
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: 'hsl(var(--success))' }} />
          Subiu
        </span>
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: 'hsl(var(--destructive))' }} />
          Caiu
        </span>
      </div>
      {data.truncated.shown < data.truncated.total && (
        <p className="text-[10px] text-muted-foreground text-center mt-1">
          Exibindo {data.truncated.shown} de {data.truncated.total} grupos
        </p>
      )}
    </div>
  );
}
