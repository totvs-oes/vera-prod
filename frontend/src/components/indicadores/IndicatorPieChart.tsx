import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { SeriesPoint } from '@/lib/custom-indicator-engine';
import { CHART_PALETTE } from '@/types/customIndicator';

interface Props {
  data: SeriesPoint[];
  valueFormatter: (value: number) => string;
  height?: number;
}

function PieTooltip({ active, payload, valueFormatter }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-medium text-foreground mb-1">{p.name}</p>
      <p className="font-semibold text-primary">{valueFormatter(p.value)}</p>
    </div>
  );
}

export function IndicatorPieChart({ data, valueFormatter, height = 220 }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
        Nenhum dado no filtro escolhido
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius="45%" outerRadius="75%" paddingAngle={2} isAnimationActive={false}>
          {data.map((_, i) => (
            <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip content={<PieTooltip valueFormatter={valueFormatter} />} />
        <Legend
          wrapperStyle={{ fontSize: 11, paddingTop: 4 }}
          formatter={value => <span style={{ color: 'hsl(var(--muted-foreground))' }}>{value}</span>}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
