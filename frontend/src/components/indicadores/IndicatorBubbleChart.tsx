import { ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell } from 'recharts';
import { BubbleData } from '@/lib/custom-indicator-engine';
import { IndicatorAggregation, IndicatorField, FIELD_LABELS, formatIndicatorValue, CHART_PALETTE } from '@/types/customIndicator';

interface Props {
  data: BubbleData;
  aggregation: IndicatorAggregation;
  xField: IndicatorField;
  yField: IndicatorField;
  sizeField: IndicatorField;
  height?: number;
}

function BubbleTooltip({ active, payload, aggregation, xField, yField, sizeField }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-xs space-y-1">
      <p className="font-medium text-foreground mb-1">{p.label}</p>
      <p className="flex items-center gap-1.5">
        <span className="text-muted-foreground">{FIELD_LABELS[xField]}:</span>
        <span className="font-semibold text-foreground">{formatIndicatorValue(aggregation, xField, p.x)}</span>
      </p>
      <p className="flex items-center gap-1.5">
        <span className="text-muted-foreground">{FIELD_LABELS[yField]}:</span>
        <span className="font-semibold text-foreground">{formatIndicatorValue(aggregation, yField, p.y)}</span>
      </p>
      <p className="flex items-center gap-1.5">
        <span className="text-muted-foreground">{FIELD_LABELS[sizeField]}:</span>
        <span className="font-semibold text-foreground">{formatIndicatorValue(aggregation, sizeField, p.size)}</span>
      </p>
    </div>
  );
}

// Cada bolha é um grupo (Agrupar por); posição/tamanho vêm de 3 campos próprios do bubble
// chart (Eixo X/Eixo Y/Tamanho), não do "Campo" genérico — por isso o formato de cada eixo é
// resolvido por campo (formatIndicatorValue por xField/yField/sizeField), não um só pro gráfico inteiro.
export function IndicatorBubbleChart({ data, aggregation, xField, yField, sizeField, height }: Props) {
  if (data.points.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
        Nenhum dado no filtro escolhido
      </div>
    );
  }

  const { shown, total } = data.truncated;

  return (
    <div>
      <ResponsiveContainer width="100%" height={height ?? 260}>
        <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
          <XAxis
            type="number"
            dataKey="x"
            name={FIELD_LABELS[xField]}
            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
            tickFormatter={v => formatIndicatorValue(aggregation, xField, v)}
            label={{ value: FIELD_LABELS[xField], position: 'insideBottom', offset: -4, fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name={FIELD_LABELS[yField]}
            width={70}
            tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
            tickFormatter={v => formatIndicatorValue(aggregation, yField, v)}
            label={{ value: FIELD_LABELS[yField], angle: -90, position: 'insideLeft', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
          />
          <ZAxis type="number" dataKey="size" range={[80, 800]} name={FIELD_LABELS[sizeField]} />
          <Tooltip content={<BubbleTooltip aggregation={aggregation} xField={xField} yField={yField} sizeField={sizeField} />} cursor={{ strokeDasharray: '3 3' }} />
          <Scatter data={data.points} isAnimationActive={false}>
            {data.points.map((_, i) => (
              <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} fillOpacity={0.75} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 justify-center">
        {data.points.map((p, i) => (
          <span key={p.key} className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: CHART_PALETTE[i % CHART_PALETTE.length] }} />
            {p.label}
          </span>
        ))}
      </div>
      {shown < total && (
        <p className="text-[10px] text-muted-foreground text-center mt-1">Exibindo {shown} de {total} grupos</p>
      )}
    </div>
  );
}
