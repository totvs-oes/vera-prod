import { useEffect, useMemo, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Pencil, Trash2, Gauge, Lock, Users2, Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { CustomIndicator, COLOR_CLASSES, ColorOption, formatCatalogValue } from '@/types/customIndicator';
import { INDICATOR_ICONS } from '@/lib/custom-indicator-icons';
import { apiRunAnalyticsQuery } from '@/lib/api';
import type { CatalogSource, FilterSpec } from '@/types/analytics';
import { IndicatorChart } from './IndicatorChart';
import { IndicatorGroupedBarChart } from './IndicatorGroupedBarChart';
import { CatalogAdvancedChart, AdvancedChartType } from './CatalogAdvancedChart';
import { pivotRowsToMatrix } from '@/lib/analytics-pivot';
import { downloadRowsXLSX } from '@/lib/reports/exportRows';
import type { SeriesPoint } from '@/lib/custom-indicator-engine';

const ADVANCED: ReadonlySet<string> = new Set(['bubble', 'parallel', 'slope', 'boxplot']);

interface Props {
  indicator: CustomIndicator;
  source?: CatalogSource; // da fonte, só pra rotular valores de dimensão (enum -> label)
  extraFilters?: FilterSpec[]; // filtros da barra global, já traduzidos p/ o catálogo
  canManage: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

// Card de um indicador dirigido pelo catálogo. Busca a própria agregação no servidor
// (POST /api/analytics/query) — ao contrário dos indicadores legados, que são calculados no
// navegador pelo engine. Suporta pivot (2 dimensões -> barra agrupada), filtros globais e
// exportação XLSX das linhas por trás do número. Sortável igual ao IndicatorCard.
export function CatalogIndicatorCard({ indicator, source, extraFilters = [], canManage, onEdit, onDelete }: Props) {
  const cat = indicator.config.catalog!;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: indicator.id, disabled: !canManage });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  const [rows, setRows] = useState<{ key: unknown; key2?: unknown; value: number; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Filtros efetivos = filtros do indicador + filtros da barra global (AND).
  const mergedFilters = useMemo(() => [...cat.filters, ...extraFilters], [cat.filters, extraFilters]);
  const filtersKey = JSON.stringify(mergedFilters);
  const isChart = cat.visualization === 'chart';
  const isAdvanced = isChart && ADVANCED.has(cat.chartType ?? '');
  const isPivot = isChart && !isAdvanced && !!cat.groupBy && !!cat.groupBy2;

  const querySpec = useMemo(() => ({
    source: cat.source,
    aggregation: cat.aggregation,
    measure: cat.aggregation === 'count' ? null : cat.measure,
    groupBy: cat.groupBy,
    groupBy2: isPivot ? cat.groupBy2 : null,
    filters: mergedFilters,
  }), [cat.source, cat.aggregation, cat.measure, cat.groupBy, cat.groupBy2, isPivot, mergedFilters]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiRunAnalyticsQuery({ ...querySpec, mode: 'aggregate' })
      .then((res) => { if (!cancelled && res.mode === 'aggregate') setRows(res.rows); })
      .catch(() => { if (!cancelled) setRows([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat.source, cat.aggregation, cat.measure, cat.groupBy, cat.groupBy2, isPivot, filtersKey]);

  const groupByField = source?.fields.find((f) => f.key === cat.groupBy);
  const groupBy2Field = source?.fields.find((f) => f.key === cat.groupBy2);
  const labelFor = (field: typeof groupByField, key: unknown): string => {
    if (key == null || key === '') return '—';
    const str = String(key);
    const hit = field?.enumValues?.find((e) => e.value === str);
    return hit ? hit.label : str;
  };

  const series: SeriesPoint[] = useMemo(
    () => rows.map((r) => ({ key: String(r.key ?? ''), label: labelFor(groupByField, r.key), value: r.value })),
    [rows, groupByField]
  );

  const matrix = useMemo(
    () => (isPivot ? pivotRowsToMatrix(rows, (k) => labelFor(groupByField, k), (k) => labelFor(groupBy2Field, k)) : null),
    [isPivot, rows, groupByField, groupBy2Field]
  );

  const numberValue = useMemo(() => {
    if (cat.groupBy) {
      const hit = rows.find((r) => String(r.key ?? '') === (cat.groupValue ?? ''));
      return hit ? hit.value : 0;
    }
    return rows.length ? rows[0].value : 0;
  }, [rows, cat.groupBy, cat.groupValue]);

  const exportXLSX = async () => {
    setExporting(true);
    try {
      const res = await apiRunAnalyticsQuery({ ...querySpec, groupBy: null, groupBy2: null, mode: 'detail', limit: 5000 });
      if (res.mode === 'detail') {
        if (res.rows.length === 0) { toast.error('Sem linhas para exportar.'); return; }
        const safe = indicator.name.replace(/[^\w.-]+/g, '-').slice(0, 40);
        downloadRowsXLSX(res.rows, `indicador-${safe}-${new Date().toISOString().slice(0, 10)}`, indicator.name);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao exportar');
    } finally {
      setExporting(false);
    }
  };

  const Icon = INDICATOR_ICONS[indicator.icon as keyof typeof INDICATOR_ICONS] ?? Gauge;
  const classes = COLOR_CLASSES[indicator.color as ColorOption] ?? COLOR_CLASSES.primary;
  const groupLabel = cat.groupBy && !isChart ? labelFor(groupByField, cat.groupValue) : undefined;
  const fmt = (v: number) => formatCatalogValue(cat.unit, cat.aggregation, v);

  const dragHandle = canManage ? (
    <button type="button" {...attributes} {...listeners}
      className="cursor-grab active:cursor-grabbing touch-none text-muted-foreground/40 hover:text-muted-foreground transition-colors shrink-0"
      title="Arrastar para reordenar">
      <GripVertical className="w-3.5 h-3.5" />
    </button>
  ) : <span className="w-3.5 h-3.5 shrink-0" />;

  const visibilityBadge = (
    <span className="text-muted-foreground/40 shrink-0" title={indicator.shared ? 'Compartilhado — todo mundo vê' : 'Privado — só você vê'}>
      {indicator.shared ? <Users2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
    </span>
  );

  const controls = (
    <div className="hidden group-hover:flex items-center gap-1">
      <button onClick={exportXLSX} disabled={exporting} className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors" aria-label="Exportar XLSX" title="Baixar linhas (XLSX)">
        {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
      </button>
      {canManage && (
        <>
          <button onClick={onEdit} className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors" aria-label="Editar indicador">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button onClick={onDelete} className="p-1 rounded text-muted-foreground hover:text-destructive transition-colors" aria-label="Excluir indicador">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </div>
  );

  if (isChart) {
    return (
      <div ref={setNodeRef} style={style} className="glass-card p-4 space-y-3 group relative sm:col-span-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {dragHandle}
            <span className={cn('inline-flex p-1.5 rounded-md', classes.bg)}><Icon className={cn('w-3.5 h-3.5', classes.color)} /></span>
            <p className="text-xs font-medium text-foreground">{indicator.name}</p>
            {visibilityBadge}
          </div>
          {controls}
        </div>
        {isAdvanced ? (
          <CatalogAdvancedChart
            sourceKey={cat.source}
            sourceFields={source?.fields ?? []}
            aggregation={cat.aggregation}
            measures={cat.measures ?? []}
            groupBy={cat.groupBy}
            filters={mergedFilters}
            chartType={cat.chartType as AdvancedChartType}
          />
        ) : loading ? (
          <p className="text-[11px] text-muted-foreground py-8 text-center">Carregando…</p>
        ) : rows.length === 0 ? (
          <p className="text-[11px] text-muted-foreground py-8 text-center">Sem dados.</p>
        ) : isPivot && matrix ? (
          <IndicatorGroupedBarChart data={matrix} stacked={false} valueFormatter={fmt} />
        ) : (
          <IndicatorChart chartType={cat.chartType ?? 'bar'} data={series} valueFormatter={fmt} />
        )}
      </div>
    );
  }

  return (
    <div ref={setNodeRef} style={style} className="glass-card p-4 space-y-3 group relative">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-1.5">
          {dragHandle}
          <span className={cn('inline-flex p-2 rounded-lg', classes.bg)}><Icon className={cn('w-4 h-4', classes.color)} /></span>
          {visibilityBadge}
        </div>
        {controls}
      </div>
      <div>
        <p className="text-xl font-bold text-foreground leading-none">
          {loading ? '…' : fmt(numberValue)}
        </p>
        <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">
          {indicator.name}
          {groupLabel && <span className="text-muted-foreground/60"> · {groupLabel}</span>}
        </p>
      </div>
    </div>
  );
}
