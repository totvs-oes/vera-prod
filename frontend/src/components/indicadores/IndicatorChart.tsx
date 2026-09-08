import { SeriesPoint } from '@/lib/custom-indicator-engine';
import { ChartType } from '@/types/customIndicator';
import { IndicatorBarChart } from './IndicatorBarChart';
import { IndicatorPieChart } from './IndicatorPieChart';
import { IndicatorLineChart } from './IndicatorLineChart';
import { IndicatorTreemapChart } from './IndicatorTreemapChart';

interface Props {
  chartType: ChartType | null;
  data: SeriesPoint[];
  valueFormatter: (value: number) => string;
  height?: number;
}

// Escolhe o componente de desenho certo pro tipo de gráfico da config — usado tanto no
// preview do construtor quanto na listagem de "Meus Indicadores".
export function IndicatorChart({ chartType, data, valueFormatter, height }: Props) {
  switch (chartType) {
    case 'pie':
      return <IndicatorPieChart data={data} valueFormatter={valueFormatter} height={height} />;
    case 'line':
      return <IndicatorLineChart data={data} valueFormatter={valueFormatter} height={height} />;
    case 'treemap':
      return <IndicatorTreemapChart data={data} valueFormatter={valueFormatter} height={height} />;
    case 'bar':
    default:
      return <IndicatorBarChart data={data} valueFormatter={valueFormatter} height={height} />;
  }
}
