import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Download, Save, Trash2, Table2, BarChart3, Lock, Users2, Gauge } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select as ShadcnSelect, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import {
  apiGetAnalyticsCatalog, apiRunAnalyticsQuery, apiCreateCustomIndicator,
  apiGetExplorations, apiCreateExploration, apiDeleteExploration,
} from '@/lib/api';
import {
  AnalyticsCatalog, CatalogSource, CatalogField, Aggregation, FilterSpec, QuerySpec, Exploration,
} from '@/types/analytics';
import {
  formatCatalogValue, FieldUnit, CatalogIndicatorConfig, CatalogChartType, EMPTY_CONFIG,
  ICON_OPTIONS, COLOR_OPTIONS, COLOR_CLASSES, IconOption, ColorOption,
} from '@/types/customIndicator';
import { INDICATOR_ICONS } from '@/lib/custom-indicator-icons';
import { AnalyticsFilterEditor } from './AnalyticsFilterEditor';
import { IndicatorChart } from './IndicatorChart';
import { IndicatorGroupedBarChart } from './IndicatorGroupedBarChart';
import { CatalogAdvancedChart, AdvancedChartType } from './CatalogAdvancedChart';
import { AdvancedMeasurePicker } from './AdvancedMeasurePicker';
import { pivotRowsToMatrix } from '@/lib/analytics-pivot';
import { downloadRowsXLSX } from '@/lib/reports/exportRows';
import type { SeriesPoint } from '@/lib/custom-indicator-engine';

const CHART_OPTIONS: { value: CatalogChartType; label: string }[] = [
  { value: 'bar', label: 'Barra' },
  { value: 'pie', label: 'Pizza' },
  { value: 'line', label: 'Linha' },
  { value: 'treemap', label: 'Treemap' },
  { value: 'bubble', label: 'Bolha' },
  { value: 'parallel', label: 'Coordenadas paralelas' },
  { value: 'slope', label: 'Slope' },
  { value: 'boxplot', label: 'Box plot' },
];
const ADVANCED: ReadonlySet<string> = new Set(['bubble', 'parallel', 'slope', 'boxplot']);
const ADV_MIN: Record<string, number> = { bubble: 3, parallel: 3, slope: 2, boxplot: 1 };

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  // Chamado após salvar um indicador (para a lista recarregar).
  onSaved: () => void;
}

const AGG_OPTIONS: { value: Aggregation; label: string }[] = [
  { value: 'count', label: 'Contagem' },
  { value: 'sum', label: 'Soma' },
  { value: 'avg', label: 'Média' },
  { value: 'min', label: 'Mínimo' },
  { value: 'max', label: 'Máximo' },
];
const NO_DIM = '__none__';

function labelForKey(field: CatalogField | undefined, key: unknown): string {
  if (key == null || key === '') return '—';
  const str = String(key);
  const hit = field?.enumValues?.find((e) => e.value === str);
  return hit ? hit.label : str;
}

export function DataExplorerModal({ open, onOpenChange, onSaved }: Props) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [catalog, setCatalog] = useState<AnalyticsCatalog | null>(null);
  const [explorations, setExplorations] = useState<Exploration[]>([]);

  // Finalização do indicador (tudo neste mesmo modal — sem pular pra outro).
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<IconOption>(ICON_OPTIONS[0]);
  const [color, setColor] = useState<ColorOption>(COLOR_OPTIONS[0]);
  const [shared, setShared] = useState(false);
  const [savingIndicator, setSavingIndicator] = useState(false);

  const [sourceKey, setSourceKey] = useState('cards');
  const [aggregation, setAggregation] = useState<Aggregation>('count');
  const [measure, setMeasure] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState<string | null>(null);
  const [groupBy2, setGroupBy2] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterSpec[]>([]);
  const [mode, setMode] = useState<'aggregate' | 'detail'>('aggregate');
  // Como mostrar o resultado agrupado: gráfico (padrão) ou tabela; e o tipo de gráfico.
  const [resultView, setResultView] = useState<'chart' | 'table'>('chart');
  const [chartType, setChartType] = useState<CatalogChartType>('bar');
  const [advMeasures, setAdvMeasures] = useState<string[]>([]); // campos dos gráficos avançados

  const [aggRows, setAggRows] = useState<{ key: unknown; key2?: unknown; value: number; count: number }[]>([]);
  const [detailRows, setDetailRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    apiGetAnalyticsCatalog().then(setCatalog).catch(() => toast.error('Erro ao carregar o catálogo'));
    refreshExplorations();
  }, [open]);

  const refreshExplorations = () => {
    apiGetExplorations().then(setExplorations).catch(() => { /* lista indisponível */ });
  };

  const source: CatalogSource | undefined = useMemo(() => catalog?.sources.find((s) => s.key === sourceKey), [catalog, sourceKey]);
  const measures = useMemo(() => source?.fields.filter((f) => f.role === 'measure') ?? [], [source]);
  const dimensions = useMemo(() => source?.fields.filter((f) => f.role === 'dimension') ?? [], [source]);
  const measureField = measures.find((m) => m.key === measure);
  const unit: FieldUnit | null = aggregation === 'count' ? 'count' : ((measureField?.unit ?? null) as FieldUnit | null);
  const dim1 = dimensions.find((d) => d.key === groupBy);
  const dim2 = dimensions.find((d) => d.key === groupBy2);
  const isAdvanced = ADVANCED.has(chartType);

  const spec: QuerySpec = useMemo(() => ({
    source: sourceKey,
    aggregation,
    measure: aggregation === 'count' ? null : measure,
    groupBy,
    groupBy2: groupBy && groupBy2 ? groupBy2 : null,
    filters,
    mode,
    limit: mode === 'detail' ? 500 : undefined,
  }), [sourceKey, aggregation, measure, groupBy, groupBy2, filters, mode]);

  const specReady = !!source && (aggregation === 'count' || !!measure);

  useEffect(() => {
    if (!open || !specReady) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    const t = setTimeout(() => {
      apiRunAnalyticsQuery(spec)
        .then((res) => {
          if (cancelled) return;
          if (res.mode === 'detail') { setDetailRows(res.rows); setAggRows([]); }
          else { setAggRows(res.rows); setDetailRows([]); }
        })
        .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Erro na consulta'); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [spec, specReady, open]);

  const setSource = (key: string) => {
    setSourceKey(key);
    setAggregation('count'); setMeasure(null); setGroupBy(null); setGroupBy2(null); setFilters([]);
  };
  const onAggregation = (a: Aggregation) => {
    setAggregation(a);
    if (a !== 'count' && !measure) setMeasure(measures[0]?.key ?? null);
  };

  const fmt = (v: number) => formatCatalogValue(unit, aggregation, v);
  const valueLabel = aggregation === 'count' ? (source?.countLabel ?? 'Contagem') : (measureField?.label ?? 'Valor');

  const pivot = useMemo(() => {
    if (!groupBy2 || aggRows.length === 0) return null;
    const rowKeys: string[] = [];
    const colKeys: string[] = [];
    const cells = new Map<string, number>();
    for (const r of aggRows) {
      const rk = String(r.key ?? ''); const ck = String(r.key2 ?? '');
      if (!rowKeys.includes(rk)) rowKeys.push(rk);
      if (!colKeys.includes(ck)) colKeys.push(ck);
      cells.set(`${rk}|||${ck}`, r.value);
    }
    return { rowKeys, colKeys, cells };
  }, [aggRows, groupBy2]);

  // Série (gráfico simples) e matriz (pivot → barra agrupada) para a prévia visual.
  const series: SeriesPoint[] = useMemo(
    () => aggRows.map((r) => ({ key: String(r.key ?? ''), label: labelForKey(dim1, r.key), value: r.value })),
    [aggRows, dim1]
  );
  const matrix = useMemo(
    () => (groupBy2 && aggRows.length ? pivotRowsToMatrix(aggRows, (k) => labelForKey(dim1, k), (k) => labelForKey(dim2, k)) : null),
    [groupBy2, aggRows, dim1, dim2]
  );

  const exportXLSX = () => {
    let rows: Record<string, unknown>[];
    if (mode === 'detail') {
      rows = detailRows;
    } else if (pivot && dim1 && dim2) {
      rows = pivot.rowKeys.map((rk) => {
        const row: Record<string, unknown> = { [dim1.label]: labelForKey(dim1, rk) };
        pivot.colKeys.forEach((ck) => { row[labelForKey(dim2, ck)] = pivot.cells.get(`${rk}|||${ck}`) ?? 0; });
        return row;
      });
    } else if (groupBy && dim1) {
      rows = aggRows.map((r) => ({ [dim1.label]: labelForKey(dim1, r.key), [valueLabel]: r.value, Contagem: r.count }));
    } else {
      rows = aggRows.map((r) => ({ [valueLabel]: r.value, Contagem: r.count }));
    }
    if (rows.length === 0) { toast.error('Nada para exportar.'); return; }
    downloadRowsXLSX(rows, `exploracao-${new Date().toISOString().slice(0, 10)}`, 'Exploração');
  };

  const saveExploration = async () => {
    const name = window.prompt('Nome da exploração:')?.trim();
    if (!name) return;
    const shared = window.confirm('Compartilhar com todo mundo? (OK = compartilhada, Cancelar = privada)');
    try {
      await apiCreateExploration({ name, config: spec, shared });
      toast.success('Exploração salva');
      refreshExplorations();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar');
    }
  };
  const loadExploration = (ex: Exploration) => {
    const c = ex.config;
    setSourceKey(c.source);
    setAggregation(c.aggregation ?? 'count');
    setMeasure(c.measure ?? null);
    setGroupBy(c.groupBy ?? null);
    setGroupBy2(c.groupBy2 ?? null);
    setFilters(c.filters ?? []);
    setMode(c.mode === 'detail' ? 'detail' : 'aggregate');
    toast.success(`Exploração "${ex.name}" carregada`);
  };
  const removeExploration = async (ex: Exploration) => {
    if (!window.confirm(`Excluir a exploração "${ex.name}"?`)) return;
    try {
      await apiDeleteExploration(ex.id);
      setExplorations((prev) => prev.filter((e) => e.id !== ex.id));
      toast.success('Exploração excluída');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir');
    }
  };
  const canManage = (ex: Exploration) => isAdmin || ex.createdBy === user?.id;

  // Salva a consulta atual como indicador de catálogo — TUDO neste modal, sem abrir outro.
  const createIndicator = async () => {
    if (!specReady) return;
    if (!name.trim()) { toast.error('Dê um nome ao indicador.'); return; }
    // Gráfico avançado precisa de dimensão (Eixo X) e do nº de campos do tipo.
    if (groupBy && isAdvanced) {
      const need = ADV_MIN[chartType];
      if (advMeasures.filter(Boolean).length < need) {
        toast.error(`Este gráfico precisa de ${need === 1 ? '1 campo' : `${need} campos`}.`);
        return;
      }
    }
    const config: CatalogIndicatorConfig = {
      source: sourceKey,
      aggregation,
      measure: aggregation === 'count' ? null : measure,
      groupBy,
      groupBy2: groupBy && groupBy2 && !isAdvanced ? groupBy2 : null,
      filters,
      visualization: groupBy ? 'chart' : 'number',
      chartType: groupBy ? chartType : null,
      measures: groupBy && isAdvanced ? advMeasures.filter(Boolean) : undefined,
      groupValue: null,
      unit,
      measureLabel: aggregation === 'count' ? (source?.countLabel ?? 'Registros') : (measureField?.label ?? ''),
    };
    setSavingIndicator(true);
    try {
      await apiCreateCustomIndicator({
        name: name.trim(), icon, color, shared,
        config: { ...EMPTY_CONFIG, engine: 'catalog', catalog: config },
      });
      toast.success('Indicador criado');
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao criar indicador');
    } finally {
      setSavingIndicator(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl flex flex-col p-0 gap-0" style={{ maxHeight: '90vh' }}>
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
          <DialogTitle className="text-sm">Novo indicador — explorar dados</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-5">
            {/* Configuração */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Fonte de dado</Label>
                <ShadcnSelect value={sourceKey} onValueChange={setSource}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Fonte" /></SelectTrigger>
                  <SelectContent>
                    {catalog?.sources.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
                  </SelectContent>
                </ShadcnSelect>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Eixo Y — agregação</Label>
                  <ShadcnSelect value={aggregation} onValueChange={(v) => onAggregation(v as Aggregation)}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {AGG_OPTIONS.map((a) => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
                    </SelectContent>
                  </ShadcnSelect>
                </div>
                {aggregation !== 'count' && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Eixo Y — campo</Label>
                    <ShadcnSelect value={measure ?? undefined} onValueChange={setMeasure}>
                      <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Campo" /></SelectTrigger>
                      <SelectContent>
                        {measures.map((m) => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}
                      </SelectContent>
                    </ShadcnSelect>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Eixo X (dimensão — linhas)</Label>
                <ShadcnSelect value={groupBy ?? NO_DIM} onValueChange={(v) => { setGroupBy(v === NO_DIM ? null : v); if (v === NO_DIM) setGroupBy2(null); }}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_DIM}>Nenhum (total)</SelectItem>
                    {dimensions.map((d) => <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>)}
                  </SelectContent>
                </ShadcnSelect>
              </div>

              {groupBy && !isAdvanced && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Cruzar por (colunas — pivot)</Label>
                  <ShadcnSelect value={groupBy2 ?? NO_DIM} onValueChange={(v) => setGroupBy2(v === NO_DIM ? null : v)}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_DIM}>Nenhum</SelectItem>
                      {dimensions.filter((d) => d.key !== groupBy).map((d) => <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>)}
                    </SelectContent>
                  </ShadcnSelect>
                </div>
              )}

              {groupBy && isAdvanced && (
                <AdvancedMeasurePicker chartType={chartType as AdvancedChartType} measureFields={measures} measures={advMeasures} onChange={setAdvMeasures} />
              )}

              <AnalyticsFilterEditor fields={source?.fields ?? []} filters={filters} onChange={setFilters} />

              <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                <Label className="text-xs font-normal">Ver linhas (detalhe/auditoria)</Label>
                <Switch checked={mode === 'detail'} onCheckedChange={(v) => setMode(v ? 'detail' : 'aggregate')} />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" className="gap-1.5" onClick={saveExploration} disabled={!specReady} title="Salva a consulta ad-hoc para reusar depois">
                  <Save className="w-3.5 h-3.5" /> Exploração
                </Button>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={exportXLSX} disabled={!specReady || loading}>
                  <Download className="w-3.5 h-3.5" /> XLSX
                </Button>
              </div>

              {/* Finalização do indicador — tudo aqui mesmo */}
              <div className="rounded-md border border-border p-3 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <Gauge className="w-3.5 h-3.5" /> Salvar como indicador
                </div>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do indicador" className="h-9 text-sm" />
                <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                  <Label className="text-xs font-normal">Compartilhar com todo mundo</Label>
                  <Switch checked={shared} onCheckedChange={setShared} />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ICON_OPTIONS.map((opt) => {
                    const Ic = INDICATOR_ICONS[opt];
                    return (
                      <button key={opt} type="button" onClick={() => setIcon(opt)}
                        className={cn('w-7 h-7 rounded-md border flex items-center justify-center transition-colors',
                          icon === opt ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40')}>
                        <Ic className="w-3.5 h-3.5 text-foreground" />
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_OPTIONS.map((opt) => (
                    <button key={opt} type="button" onClick={() => setColor(opt)}
                      className={cn('w-7 h-7 rounded-md border flex items-center justify-center transition-colors',
                        COLOR_CLASSES[opt].bg, color === opt ? 'ring-2 ring-offset-1 ring-primary' : '')}>
                      {color === opt && <span className={cn('w-2 h-2 rounded-full', COLOR_CLASSES[opt].color, 'bg-current')} />}
                    </button>
                  ))}
                </div>
                <Button size="sm" className="w-full gap-1.5" onClick={createIndicator} disabled={!specReady || !name.trim() || savingIndicator}>
                  {savingIndicator ? 'Salvando…' : 'Criar indicador'}
                </Button>
              </div>
            </div>

            {/* Resultado + explorações salvas */}
            <div className="space-y-4">
              <div className="glass-card p-4 min-h-[200px]">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {mode === 'detail' ? <Table2 className="w-3.5 h-3.5" /> : <BarChart3 className="w-3.5 h-3.5" />}
                    {loading ? 'Carregando…' : error ? <span className="text-destructive">{error}</span> :
                      mode === 'detail' ? `${detailRows.length} linha(s)` :
                      groupBy ? `${aggRows.length} grupo(s)` : 'Total'}
                  </div>
                  {/* Alterna Gráfico/Tabela e escolhe o tipo — só faz sentido agrupado e agregado. */}
                  {mode === 'aggregate' && groupBy && (
                    <div className="flex items-center gap-1.5">
                      <div className="flex rounded-md border border-border overflow-hidden">
                        <button type="button" onClick={() => setResultView('chart')}
                          className={cn('px-2 py-1 text-[11px]', resultView === 'chart' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted')}>Gráfico</button>
                        <button type="button" onClick={() => setResultView('table')}
                          className={cn('px-2 py-1 text-[11px] border-l border-border', resultView === 'table' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted')}>Tabela</button>
                      </div>
                      {resultView === 'chart' && (
                        <ShadcnSelect value={chartType} onValueChange={(v) => {
                          setChartType(v as CatalogChartType);
                          if (ADVANCED.has(v)) setGroupBy2(null); // avançado ignora pivot
                        }}>
                          <SelectTrigger className="h-7 text-[11px] w-36"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {CHART_OPTIONS.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                          </SelectContent>
                        </ShadcnSelect>
                      )}
                    </div>
                  )}
                </div>
                {!loading && !error && (
                  mode === 'aggregate' && groupBy && resultView === 'chart' ? (
                    isAdvanced ? (
                      <CatalogAdvancedChart
                        sourceKey={sourceKey}
                        sourceFields={source?.fields ?? []}
                        aggregation={aggregation}
                        measures={advMeasures}
                        groupBy={groupBy}
                        filters={filters}
                        chartType={chartType as AdvancedChartType}
                        height={280}
                      />
                    ) : groupBy2 && matrix ? (
                      <IndicatorGroupedBarChart data={matrix} stacked={false} valueFormatter={fmt} />
                    ) : aggRows.length > 0 ? (
                      <IndicatorChart
                        chartType={chartType}
                        data={series}
                        valueFormatter={fmt}
                        height={chartType === 'bar' ? Math.max(series.length * 28, 120) : 260}
                      />
                    ) : (
                      <p className="text-xs text-muted-foreground">Sem dados.</p>
                    )
                  ) : (
                    <ResultView
                      mode={mode} aggRows={aggRows} detailRows={detailRows}
                      groupBy={groupBy} dim1={dim1} dim2={dim2} pivot={pivot}
                      valueLabel={valueLabel} fmt={fmt}
                    />
                  )
                )}
              </div>

              {explorations.length > 0 && (
                <div className="glass-card p-4 space-y-2">
                  <p className="text-xs font-medium text-foreground">Explorações salvas</p>
                  <div className="space-y-1">
                    {explorations.map((ex) => (
                      <div key={ex.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-1.5 group">
                        <button className="flex items-center gap-1.5 text-left text-xs flex-1 min-w-0" onClick={() => loadExploration(ex)}>
                          {ex.shared ? <Users2 className="w-3 h-3 text-muted-foreground/50 shrink-0" /> : <Lock className="w-3 h-3 text-muted-foreground/50 shrink-0" />}
                          <span className="truncate">{ex.name}</span>
                          {ex.createdByName && <span className="text-muted-foreground/50 shrink-0">· {ex.createdByName}</span>}
                        </button>
                        {canManage(ex) && (
                          <button onClick={() => removeExploration(ex)} className="p-1 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ResultView({ mode, aggRows, detailRows, groupBy, dim1, dim2, pivot, valueLabel, fmt }: {
  mode: 'aggregate' | 'detail';
  aggRows: { key: unknown; key2?: unknown; value: number; count: number }[];
  detailRows: Record<string, unknown>[];
  groupBy: string | null;
  dim1: CatalogField | undefined;
  dim2: CatalogField | undefined;
  pivot: { rowKeys: string[]; colKeys: string[]; cells: Map<string, number> } | null;
  valueLabel: string;
  fmt: (v: number) => string;
}) {
  if (mode === 'detail') {
    if (detailRows.length === 0) return <p className="text-xs text-muted-foreground">Sem linhas.</p>;
    const cols = Object.keys(detailRows[0]);
    return (
      <div className="overflow-auto max-h-[55vh] text-[11px]">
        <table className="w-full">
          <thead className="sticky top-0 bg-background">
            <tr className="text-left text-muted-foreground border-b border-border">
              {cols.map((c) => <th key={c} className="px-2 py-1.5 font-medium">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {detailRows.map((r, i) => (
              <tr key={i} className="border-b border-border/50">
                {cols.map((c) => <td key={c} className="px-2 py-1">{String(r[c] ?? '')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (aggRows.length === 0) return <p className="text-xs text-muted-foreground">Sem dados.</p>;

  if (!groupBy) {
    return (
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-bold text-foreground">{fmt(aggRows[0].value)}</span>
        <span className="text-xs text-muted-foreground">{valueLabel} · {aggRows[0].count} registro(s)</span>
      </div>
    );
  }

  if (pivot && dim1 && dim2) {
    return (
      <div className="overflow-auto max-h-[55vh] text-[11px]">
        <table className="w-full">
          <thead className="sticky top-0 bg-background">
            <tr className="text-left text-muted-foreground border-b border-border">
              <th className="px-2 py-1.5 font-medium">{dim1.label} \ {dim2.label}</th>
              {pivot.colKeys.map((ck) => <th key={ck} className="px-2 py-1.5 font-medium text-right">{labelForKey(dim2, ck)}</th>)}
            </tr>
          </thead>
          <tbody>
            {pivot.rowKeys.map((rk) => (
              <tr key={rk} className="border-b border-border/50">
                <td className="px-2 py-1 font-medium">{labelForKey(dim1, rk)}</td>
                {pivot.colKeys.map((ck) => <td key={ck} className="px-2 py-1 text-right">{fmt(pivot.cells.get(`${rk}|||${ck}`) ?? 0)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="overflow-auto max-h-[55vh] text-xs">
      <table className="w-full">
        <thead className="sticky top-0 bg-background">
          <tr className="text-left text-muted-foreground border-b border-border">
            <th className="px-2 py-1.5 font-medium">{dim1?.label ?? 'Grupo'}</th>
            <th className="px-2 py-1.5 font-medium text-right">{valueLabel}</th>
            <th className="px-2 py-1.5 font-medium text-right">Contagem</th>
          </tr>
        </thead>
        <tbody>
          {aggRows.map((r, i) => (
            <tr key={i} className="border-b border-border/50">
              <td className="px-2 py-1">{labelForKey(dim1, r.key)}</td>
              <td className="px-2 py-1 text-right font-medium">{fmt(r.value)}</td>
              <td className="px-2 py-1 text-right text-muted-foreground">{r.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
