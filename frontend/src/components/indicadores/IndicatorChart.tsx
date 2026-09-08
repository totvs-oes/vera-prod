import { BubbleData, MatrixData, ParallelData, SeriesPoint } from '@/lib/custom-indicator-engine';
import { ChartType, IndicatorAggregation, IndicatorField } from '@/types/customIndicator';
import { IndicatorBarChart } from './IndicatorBarChart';
import { IndicatorGroupedBarChart } from './IndicatorGroupedBarChart';
import { IndicatorPieChart } from './IndicatorPieChart';
import { IndicatorLineChart } from './IndicatorLineChart';
import { IndicatorTreemapChart } from './IndicatorTreemapChart';
import { IndicatorBubbleChart } from './IndicatorBubbleChart';
import { IndicatorParallelChart } from './IndicatorParallelChart';

interface Props {
  chartType: ChartType | null;
  data: SeriesPoint[];
  // Só usado quando chartType === 'bar' e o indicador tem "Quebrar por" — nesse caso
  // `matrixData` manda, e `data` (série de uma dimensão) é ignorada.
  matrixData?: MatrixData | null;
  stacked?: boolean;
  // Bolha e coordenadas paralelas agregam vários campos por grupo (não o "Campo" genérico da
  // config) — por isso precisam da `aggregation` e dos campos próprios à parte de `data`.
  bubbleData?: BubbleData | null;
  bubbleXField?: IndicatorField | null;
  bubbleYField?: IndicatorField | null;
  bubbleSizeField?: IndicatorField | null;
  parallelData?: ParallelData | null;
  aggregation?: IndicatorAggregation;
  valueFormatter: (value: number) => string;
  height?: number;
}

// Escolhe o componente de desenho certo pro tipo de gráfico da config — usado tanto no
// preview do construtor quanto na listagem de "Meus Indicadores".
export function IndicatorChart({
  chartType, data, matrixData, stacked, bubbleData, bubbleXField, bubbleYField, bubbleSizeField,
  parallelData, aggregation, valueFormatter, height,
}: Props) {
  if (chartType === 'bar' && matrixData) {
    return <IndicatorGroupedBarChart data={matrixData} stacked={!!stacked} valueFormatter={valueFormatter} height={height} />;
  }
  if (chartType === 'bubble' && bubbleData && bubbleXField && bubbleYField && bubbleSizeField) {
    return (
      <IndicatorBubbleChart
        data={bubbleData}
        aggregation={aggregation ?? 'sum'}
        xField={bubbleXField}
        yField={bubbleYField}
        sizeField={bubbleSizeField}
        height={height}
      />
    );
  }
  if (chartType === 'parallel' && parallelData) {
    return <IndicatorParallelChart data={parallelData} aggregation={aggregation ?? 'sum'} height={height} />;
  }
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
