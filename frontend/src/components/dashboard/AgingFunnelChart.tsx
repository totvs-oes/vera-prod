import { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { AgingStage } from '@/hooks/useDashboardIndicators';
import { InfoPopover } from '@/components/dashboard/KpiCard';

interface Props {
  data: AgingStage[];
  loading?: boolean;
}

function AgingTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-medium text-foreground mb-1">{label}</p>
      <p className="font-semibold" style={{ color: payload[0].payload.color }}>
        {payload[0].value} dias em média
      </p>
    </div>
  );
}

export function AgingFunnelChart({ data, loading }: Props) {
  const yAxisWidth = useMemo(
    () => Math.min(Math.max(data.reduce((m, d) => Math.max(m, d.name.length), 0) * 7, 80), 200),
    [data]
  );

  return (
    <div className="glass-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <p className="text-xs font-semibold uppercase tracking-widest">Tempo Médio por Etapa do Funil (Dias)</p>
        <InfoPopover text="Tempo médio, em dias, que os clientes ativos ficam parados em cada etapa do funil — ajuda a enxergar gargalos, ou seja, etapas em que os negócios demoram demais para andar. Vem do histórico de movimentação dos cards entre as colunas do Pipeline." />
      </div>
      {loading || data.length === 0 ? (
        <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
          {loading ? 'Carregando…' : 'Nenhum dado disponível'}
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={Math.max(data.length * 36, 160)}>
          <BarChart data={data} layout="vertical" margin={{ left: 0, right: 24, top: 0, bottom: 0 }}>
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="name" width={yAxisWidth} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
            <Tooltip content={<AgingTooltip />} cursor={{ fill: 'hsl(var(--muted)/0.3)' }} />
            <Bar dataKey="avgDays" radius={[0, 4, 4, 0]} label={{ position: 'right', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}>
              {data.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
