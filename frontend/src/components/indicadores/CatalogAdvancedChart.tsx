import { useEffect, useMemo, useState } from 'react';
import { apiRunAnalyticsQuery } from '@/lib/api';
import type { CatalogField, FilterSpec, Aggregation } from '@/types/analytics';
import { formatCatalogValue, FieldUnit } from '@/types/customIndicator';
import type { IndicatorAggregation, IndicatorField } from '@/types/customIndicator';
import type { BubbleData, ParallelData, SlopeData, BoxPlotData } from '@/lib/custom-indicator-engine';
import { IndicatorBubbleChart } from './IndicatorBubbleChart';
import { IndicatorParallelChart } from './IndicatorParallelChart';
import { IndicatorSlopeChart } from './IndicatorSlopeChart';
import { IndicatorBoxPlotChart } from './IndicatorBoxPlotChart';

export type AdvancedChartType = 'bubble' | 'parallel' | 'slope' | 'boxplot';

// Linha de resultado (multi-medida OU distribuição) — campos opcionais conforme o modo.
type AdvRow = {
  key: unknown;
  values?: number[];
  min?: number; q1?: number; median?: number; q3?: number; max?: number; count?: number;
};

interface Props {
  sourceKey: string;
  sourceFields: CatalogField[];
  aggregation: Aggregation;
  measures: string[];      // campos escolhidos (bolha:3, slope:2, paralelas:3-6, boxplot:1)
  groupBy: string | null;
  filters: FilterSpec[];
  chartType: AdvancedChartType;
  height?: number;
}

// Quantos campos cada tipo exige (paralelas aceita 3 a 6).
const MIN_MEASURES: Record<AdvancedChartType, number> = { bubble: 3, parallel: 3, slope: 2, boxplot: 1 };

// Renderiza um gráfico avançado dirigido pelo catálogo: busca a consulta multi-medida (bolha/
// paralelas/slope) ou de distribuição (box plot) no servidor, monta a estrutura esperada pelos
// componentes de gráfico e passa rótulos/formatação do catálogo (fallback interno = legado).
export function CatalogAdvancedChart({ sourceKey, sourceFields, aggregation, measures, groupBy, filters, chartType, height }: Props) {
  const [rows, setRows] = useState<AdvRow[]>([]);
  const [loading, setLoading] = useState(false);

  const need = MIN_MEASURES[chartType];
  const ready = !!groupBy && measures.length >= need;
  const filtersKey = JSON.stringify(filters);
  const measuresKey = measures.join(',');

  useEffect(() => {
    if (!ready) { setRows([]); return; }
    let cancelled = false;
    setLoading(true);
    const req = chartType === 'boxplot'
      ? { source: sourceKey, measure: measures[0], groupBy, filters, mode: 'distribution' as const }
      : { source: sourceKey, measures: measures.map((f) => ({ field: f, agg: aggregation })), groupBy, filters, mode: 'multi' as const };
    apiRunAnalyticsQuery(req)
      .then((res) => { if (!cancelled && (res.mode === 'multi' || res.mode === 'distribution')) setRows(res.rows as AdvRow[]); })
      .catch(() => { if (!cancelled) setRows([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey, aggregation, measuresKey, groupBy, chartType, filtersKey, ready]);

  const groupByField = sourceFields.find((f) => f.key === groupBy);
  const groupLabel = (key: unknown): string => {
    if (key == null || key === '') return '—';
    const str = String(key);
    const hit = groupByField?.enumValues?.find((e) => e.value === str);
    return hit ? hit.label : str;
  };
  const fieldLabel = (k: string) => sourceFields.find((f) => f.key === k)?.label ?? k;
  const unitOf = (k: string) => (sourceFields.find((f) => f.key === k)?.unit ?? null) as FieldUnit | null;
  const formatValue = (k: string, v: number) => formatCatalogValue(unitOf(k), aggregation, v);
  const aggProp = 'avg' as IndicatorAggregation; // dummy p/ satisfazer o tipo; formatação vem do override

  const bubble: BubbleData = useMemo(() => ({
    points: rows.map((r) => ({ key: String(r.key ?? ''), label: groupLabel(r.key), x: r.values?.[0] ?? 0, y: r.values?.[1] ?? 0, size: r.values?.[2] ?? 0 })),
    truncated: { shown: rows.length, total: rows.length },
  }), [rows, groupByField]);

  const parallel: ParallelData = useMemo(() => ({
    axes: measures.map((f) => ({ field: f as IndicatorField, label: fieldLabel(f) })),
    lines: rows.map((r) => ({
      key: String(r.key ?? ''), label: groupLabel(r.key),
      values: Object.fromEntries(measures.map((f, i) => [f, r.values?.[i] ?? 0])) as Partial<Record<IndicatorField, number>>,
    })),
    truncated: { shown: rows.length, total: rows.length },
  }), [rows, measures, groupByField]);

  const slope: SlopeData = useMemo(() => ({
    points: rows.map((r) => ({ key: String(r.key ?? ''), label: groupLabel(r.key), a: r.values?.[0] ?? 0, b: r.values?.[1] ?? 0 })),
    truncated: { shown: rows.length, total: rows.length },
  }), [rows, groupByField]);

  const boxplot: BoxPlotData = useMemo(() => ({
    boxes: rows.map((r) => ({ key: String(r.key ?? ''), label: groupLabel(r.key), min: r.min ?? 0, q1: r.q1 ?? 0, median: r.median ?? 0, q3: r.q3 ?? 0, max: r.max ?? 0, count: r.count ?? 0 })),
    truncated: { shown: rows.length, total: rows.length },
  }), [rows, groupByField]);

  if (!ready) {
    return <p className="text-[11px] text-muted-foreground py-8 text-center">
      Escolha {need === 1 ? 'o campo' : `${need} campos`} e um agrupamento (Eixo X) para este gráfico.
    </p>;
  }
  if (loading) return <p className="text-[11px] text-muted-foreground py-8 text-center">Carregando…</p>;
  if (rows.length === 0) return <p className="text-[11px] text-muted-foreground py-8 text-center">Sem dados.</p>;

  switch (chartType) {
    case 'bubble':
      return <IndicatorBubbleChart data={bubble} aggregation={aggProp} xField={measures[0]} yField={measures[1]} sizeField={measures[2]} height={height} fieldLabel={fieldLabel} formatValue={formatValue} />;
    case 'parallel':
      return <IndicatorParallelChart data={parallel} aggregation={aggProp} height={height} formatValue={formatValue} />;
    case 'slope':
      return <IndicatorSlopeChart data={slope} aggregation={aggProp} fieldA={measures[0]} fieldB={measures[1]} height={height} fieldLabel={fieldLabel} formatValue={formatValue} />;
    case 'boxplot':
      return <IndicatorBoxPlotChart data={boxplot} field={measures[0]} height={height} formatValue={formatValue} />;
  }
}
