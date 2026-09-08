import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { SeriesPoint } from '@/lib/custom-indicator-engine';

interface Props {
  data: SeriesPoint[];
  valueFormatter: (value: number) => string;
  height?: number;
}

function LineTooltip({ active, payload, label, valueFormatter }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-medium text-foreground mb-1">{label}</p>
      <p className="font-semibold text-primary">{valueFormatter(payload[0].value)}</p>
    </div>
  );
}

export function IndicatorLineChart({ data, valueFormatter, height = 220 }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
        Nenhum dado no filtro escolhido
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="label" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={false} tickLine={false} width={44} />
        <Tooltip content={<LineTooltip valueFormatter={valueFormatter} />} />
        <Line type="monotone" dataKey="value" stroke="hsl(var(--chart-1))" strokeWidth={2} dot={{ r: 3, fill: 'hsl(var(--chart-1))' }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
