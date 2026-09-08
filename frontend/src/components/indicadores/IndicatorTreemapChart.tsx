import { Treemap, Tooltip, ResponsiveContainer } from 'recharts';
import { SeriesPoint } from '@/lib/custom-indicator-engine';
import { CHART_PALETTE } from '@/types/customIndicator';

interface Props {
  data: SeriesPoint[];
  valueFormatter: (value: number) => string;
  height?: number;
}

function TreemapCell(props: any) {
  const { x, y, width, height, index, name } = props;
  const fill = CHART_PALETTE[index % CHART_PALETTE.length];
  const showLabel = width > 56 && height > 26;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} style={{ fill, stroke: 'hsl(var(--card))', strokeWidth: 2 }} />
      {showLabel && (
        <text x={x + 8} y={y + 18} fontSize={11} fontWeight={600} fill="hsl(var(--card))">
          {name}
        </text>
      )}
    </g>
  );
}

function TreemapTooltip({ active, payload, valueFormatter }: any) {
  if (!active || !payload?.length) return null;
  const node = payload[0]?.payload ?? {};
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-medium text-foreground mb-1">{node.name}</p>
      <p className="font-semibold text-primary">{valueFormatter(node.value ?? 0)}</p>
    </div>
  );
}

export function IndicatorTreemapChart({ data, valueFormatter, height = 220 }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-xs text-muted-foreground">
        Nenhum dado no filtro escolhido
      </div>
    );
  }

  // Área do treemap não aceita valor negativo — indicadores com esse risco (ex.: ROI) ficam
  // com o piso em 0, só pra não quebrar o desenho.
  const treemapData = data.map(d => ({ name: d.label, value: Math.max(d.value, 0) }));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <Treemap data={treemapData} dataKey="value" nameKey="name" content={<TreemapCell />} isAnimationActive={false}>
        <Tooltip content={<TreemapTooltip valueFormatter={valueFormatter} />} />
      </Treemap>
    </ResponsiveContainer>
  );
}
