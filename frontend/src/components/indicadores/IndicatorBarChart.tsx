import { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { SeriesPoint } from '@/lib/custom-indicator-engine';

const BAR_COLOR = 'hsl(var(--primary))';

interface Props {
  data: SeriesPoint[];
  valueFormatter: (value: number) => string;
  height?: number;
}

function SeriesTooltip({ active, payload, label, valueFormatter }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-medium text-foreground mb-1">{label}</p>
      <p className="font-semibold text-primary">{valueFormatter(payload[0].value)}</p>
    </div>
  );
}

export function IndicatorBarChart({ data, valueFormatter, height }: Props) {
  const yAxisWidth = useMemo(
    () => Math.min(Math.max(data.reduce((m, d) => Math.max(m, d.label.length), 0) * 6.5, 70), 160),
    [data]
  );

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
        Nenhum dado no filtro escolhido
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height ?? Math.max(data.length * 32, 120)}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 24, top: 0, bottom: 0 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="label" width={yAxisWidth} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
        <Tooltip content={<SeriesTooltip valueFormatter={valueFormatter} />} cursor={{ fill: 'hsl(var(--muted)/0.3)' }} />
        <Bar dataKey="value" radius={[0, 4, 4, 0]} isAnimationActive={false} label={{ position: 'right', fontSize: 11, fill: 'hsl(var(--muted-foreground))', formatter: valueFormatter }}>
          {data.map((_, i) => (
            <Cell key={i} fill={BAR_COLOR} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
