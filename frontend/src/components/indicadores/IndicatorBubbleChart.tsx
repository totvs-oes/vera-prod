import { ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell } from 'recharts';
import { BubbleData } from '@/lib/custom-indicator-engine';
import { IndicatorAggregation, IndicatorField, FIELD_LABELS, formatIndicatorValue, CHART_PALETTE } from '@/types/customIndicator';

interface Props {
  data: BubbleData;
  aggregation: IndicatorAggregation;
  xField: string;
  yField: string;
  sizeField: string;
  height?: number;
  // Overrides do catálogo (quando os campos não são do enum legado). Fallback = legado.
  fieldLabel?: (f: string) => string;
  formatValue?: (f: string, v: number) => string;
}

function BubbleTooltip({ active, payload, xField, yField, sizeField, flabel, fval }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-xs space-y-1">
      <p className="font-medium text-foreground mb-1">{p.label}</p>
      <p className="flex items-center gap-1.5">
        <span className="text-muted-foreground">{flabel(xField)}:</span>
        <span className="font-semibold text-foreground">{fval(xField, p.x)}</span>
      </p>
      <p className="flex items-center gap-1.5">
        <span className="text-muted-foreground">{flabel(yField)}:</span>
        <span className="font-semibold text-foreground">{fval(yField, p.y)}</span>
      </p>
      <p className="flex items-center gap-1.5">
        <span className="text-muted-foreground">{flabel(sizeField)}:</span>
        <span className="font-semibold text-foreground">{fval(sizeField, p.size)}</span>
      </p>
    </div>
  );
}

// Cada bolha é um grupo (Agrupar por); posição/tamanho vêm de 3 campos próprios do bubble
// chart (Eixo X/Eixo Y/Tamanho). Rótulo/formatação por campo são resolvidos via overrides
// (catálogo) ou, por padrão, pelo enum legado (FIELD_LABELS / formatIndicatorValue).
export function IndicatorBubbleChart({ data, aggregation, xField, yField, sizeField, height, fieldLabel, formatValue }: Props) {
  const flabel = fieldLabel ?? ((f: string) => FIELD_LABELS[f as IndicatorField] ?? f);
  const fval = formatValue ?? ((f: string, v: number) => formatIndicatorValue(aggregation, f as IndicatorField, v));

  if (data.points.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
        Nenhum dado no filtro escolhido
      </div>
    );
  }

  return (
    <div>
      <ResponsiveContainer width="100%" height={height ?? 260}>
        <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
          <XAxis
            type="number"
            dataKey="x"
            name={flabel(xField)}
            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
            tickFormatter={v => fval(xField, v)}
            label={{ value: flabel(xField), position: 'insideBottom', offset: -4, fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name={flabel(yField)}
            width={70}
            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
            tickFormatter={v => fval(yField, v)}
            label={{ value: flabel(yField), angle: -90, position: 'insideLeft', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
          />
          <ZAxis type="number" dataKey="size" range={[80, 800]} name={flabel(sizeField)} />
          <Tooltip content={<BubbleTooltip xField={xField} yField={yField} sizeField={sizeField} flabel={flabel} fval={fval} />} cursor={{ strokeDasharray: '3 3' }} />
          <Scatter data={data.points} isAnimationActive={false}>
            {data.points.map((_, i) => (
              <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} fillOpacity={0.75} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
      {data.truncated.shown < data.truncated.total && (
        <p className="text-[10px] text-muted-foreground text-center mt-1">
          Exibindo {data.truncated.shown} de {data.truncated.total} grupos
        </p>
      )}
    </div>
  );
}
