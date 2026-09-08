import { BoxPlotData, BubbleData, MatrixData, ParallelData, SeriesPoint, SlopeData } from '@/lib/custom-indicator-engine';
import { ChartType, IndicatorAggregation, IndicatorField } from '@/types/customIndicator';
import { IndicatorBarChart } from './IndicatorBarChart';
import { IndicatorGroupedBarChart } from './IndicatorGroupedBarChart';
import { IndicatorPieChart } from './IndicatorPieChart';
import { IndicatorLineChart } from './IndicatorLineChart';
import { IndicatorTreemapChart } from './IndicatorTreemapChart';
import { IndicatorBubbleChart } from './IndicatorBubbleChart';
import { IndicatorParallelChart } from './IndicatorParallelChart';
import { IndicatorSlopeChart } from './IndicatorSlopeChart';
import { IndicatorBoxPlotChart } from './IndicatorBoxPlotChart';

interface Props {
  chartType: ChartType | null;
  data: SeriesPoint[];
  // Só usado quando chartType === 'bar' e o indicador tem "Quebrar por" — nesse caso
  // `matrixData` manda, e `data` (série de uma dimensão) é ignorada.
  matrixData?: MatrixData | null;
  stacked?: boolean;
  // Bolha, coordenadas paralelas e slope agregam vários campos por grupo (não o "Campo"
  // genérico da config) — por isso precisam da `aggregation` e dos campos próprios à parte de `data`.
  bubbleData?: BubbleData | null;
  bubbleXField?: IndicatorField | null;
  bubbleYField?: IndicatorField | null;
  bubbleSizeField?: IndicatorField | null;
  parallelData?: ParallelData | null;
  slopeData?: SlopeData | null;
  slopeFieldA?: IndicatorField | null;
  slopeFieldB?: IndicatorField | null;
  // Box plot usa o "Campo" genérico (igual Número/Barra) — só precisa dele explícito porque
  // `data` (SeriesPoint[]) não carrega o campo.
  boxPlotData?: BoxPlotData | null;
  field?: IndicatorField | null;
  aggregation?: IndicatorAggregation;
  valueFormatter: (value: number) => string;
  height?: number;
}

// Escolhe o componente de desenho certo pro tipo de gráfico da config — usado tanto no
// preview do construtor quanto na listagem de "Meus Indicadores".
export function IndicatorChart({
  chartType, data, matrixData, stacked, bubbleData, bubbleXField, bubbleYField, bubbleSizeField,
  parallelData, slopeData, slopeFieldA, slopeFieldB, boxPlotData, field, aggregation, valueFormatter, height,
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
  if (chartType === 'slope' && slopeData && slopeFieldA && slopeFieldB) {
    return <IndicatorSlopeChart data={slopeData} aggregation={aggregation ?? 'sum'} fieldA={slopeFieldA} fieldB={slopeFieldB} height={height} />;
  }
  if (chartType === 'boxplot' && boxPlotData && field) {
    return <IndicatorBoxPlotChart data={boxPlotData} field={field} height={height} />;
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
