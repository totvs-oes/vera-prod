import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { MatrixData } from '@/lib/custom-indicator-engine';
import { CHART_PALETTE } from '@/types/customIndicator';

interface Props {
  data: MatrixData;
  stacked: boolean;
  valueFormatter: (value: number) => string;
  height?: number;
}

function MatrixTooltip({ active, payload, label, valueFormatter }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-xs space-y-1">
      <p className="font-medium text-foreground mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.color }} />
          <span className="text-muted-foreground">{p.dataKey}:</span>
          <span className="font-semibold text-foreground">{valueFormatter(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

// Multi-set (barras lado a lado) e empilhado são o mesmo desenho — só muda se cada <Bar> tem
// `stackId` ou não. Um <Bar> por série, sempre na mesma ordem (data.seriesKeys já vem
// ordenado e fixo do motor), garantindo cor e posição consistentes em toda categoria.
export function IndicatorGroupedBarChart({ data, stacked, valueFormatter, height }: Props) {
  if (data.rows.length === 0 || data.seriesKeys.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
        Nenhum dado no filtro escolhido
      </div>
    );
  }

  const yAxisWidth = Math.min(
    Math.max(...data.rows.map(r => String(r[data.categoryKey]).length)) * 6.5,
    160
  );
  // Empilhado é 1 barra por categoria; lado a lado precisa de espaço pra N mini-barras.
  const rowHeight = stacked ? 32 : Math.max(data.seriesKeys.length * 16, 32);
  const chartHeight = height ?? Math.max(data.rows.length * rowHeight, 140);

  const { shown: gShown, total: gTotal } = data.truncatedGroups;
  const { shown: sShown, total: sTotal } = data.truncatedSeries;
  const isTruncated = gShown < gTotal || sShown < sTotal;

  return (
    <div>
      <ResponsiveContainer width="100%" height={chartHeight}>
        <BarChart data={data.rows} layout="vertical" margin={{ left: 0, right: 24, top: 4, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey={data.categoryKey}
            width={yAxisWidth}
            tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<MatrixTooltip valueFormatter={valueFormatter} />} cursor={{ fill: 'hsl(var(--muted)/0.3)' }} />
          <Legend wrapperStyle={{ fontSize: 11, paddingTop: 4 }} />
          {data.seriesKeys.map((key, i) => (
            <Bar
              key={key}
              dataKey={key}
              stackId={stacked ? 'stack' : undefined}
              fill={CHART_PALETTE[i % CHART_PALETTE.length]}
              radius={stacked ? undefined : [0, 3, 3, 0]}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
      {isTruncated && (
        <p className="text-[10px] text-muted-foreground text-center mt-1">
          Exibindo {gShown} de {gTotal} grupos e {sShown} de {sTotal} séries
        </p>
      )}
    </div>
  );
}
