import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select as ShadcnSelect, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Table2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiCreateCustomIndicator, apiUpdateCustomIndicator, apiGetAnalyticsCatalog, apiRunAnalyticsQuery } from '@/lib/api';
import {
  CustomIndicator, EMPTY_CONFIG, CatalogIndicatorConfig, CatalogChartType, blankCatalogConfig,
  formatCatalogValue, ICON_OPTIONS, COLOR_OPTIONS, COLOR_CLASSES, IconOption, ColorOption, FieldUnit,
} from '@/types/customIndicator';
import {
  AnalyticsCatalog, CatalogSource, CatalogField, Aggregation,
} from '@/types/analytics';
import { INDICATOR_ICONS } from '@/lib/custom-indicator-icons';
import { IndicatorChart } from './IndicatorChart';
import { IndicatorGroupedBarChart } from './IndicatorGroupedBarChart';
import { CatalogAdvancedChart, AdvancedChartType } from './CatalogAdvancedChart';
import { AdvancedMeasurePicker } from './AdvancedMeasurePicker';
import { AnalyticsFilterEditor } from './AnalyticsFilterEditor';
import { pivotRowsToMatrix } from '@/lib/analytics-pivot';
import type { SeriesPoint } from '@/lib/custom-indicator-engine';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
  editing: CustomIndicator | null;
  // Config inicial para criar um indicador já pré-preenchido (ex.: "Salvar como indicador" a
  // partir do painel "Explorar dados"). Só usado quando não há `editing`.
  initialConfig?: CatalogIndicatorConfig | null;
}

const AGG_OPTIONS: { value: Aggregation; label: string }[] = [
  { value: 'count', label: 'Contagem' },
  { value: 'sum', label: 'Soma' },
  { value: 'avg', label: 'Média' },
  { value: 'min', label: 'Mínimo' },
  { value: 'max', label: 'Máximo' },
];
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
const NO_GROUP = '__none__';

// Rótulo de um valor de dimensão (mapeia enum -> label; senão mostra o valor cru).
function labelForKey(field: CatalogField | undefined, key: unknown): string {
  if (key == null || key === '') return '—';
  const str = String(key);
  const hit = field?.enumValues?.find((e) => e.value === str);
  return hit ? hit.label : str;
}

export function CatalogIndicatorModal({ open, onOpenChange, onSaved, editing, initialConfig }: Props) {
  const [catalog, setCatalog] = useState<AnalyticsCatalog | null>(null);
  const [name, setName] = useState(editing?.name ?? '');
  const [icon, setIcon] = useState<IconOption>((editing?.icon as IconOption) ?? ICON_OPTIONS[0]);
  const [color, setColor] = useState<ColorOption>((editing?.color as ColorOption) ?? COLOR_OPTIONS[0]);
  const [shared, setShared] = useState(editing?.shared ?? false);
  const [cfg, setCfg] = useState<CatalogIndicatorConfig>(() => editing?.config.catalog ?? initialConfig ?? blankCatalogConfig());
  const [saving, setSaving] = useState(false);

  // Preview ao vivo (servidor).
  const [rows, setRows] = useState<{ key: unknown; key2?: unknown; value: number; count: number }[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  // Drill-down (auditoria).
  const [detailRows, setDetailRows] = useState<Record<string, unknown>[] | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    apiGetAnalyticsCatalog().then(setCatalog).catch(() => toast.error('Erro ao carregar o catálogo analítico'));
  }, []);

  const source: CatalogSource | undefined = useMemo(
    () => catalog?.sources.find((s) => s.key === cfg.source),
    [catalog, cfg.source]
  );
  const measures = useMemo(() => source?.fields.filter((f) => f.role === 'measure') ?? [], [source]);
  const dimensions = useMemo(() => source?.fields.filter((f) => f.role === 'dimension') ?? [], [source]);
  const groupByField = dimensions.find((d) => d.key === cfg.groupBy);
  const groupBy2Field = dimensions.find((d) => d.key === cfg.groupBy2);
  const isAdvanced = cfg.visualization === 'chart' && ADVANCED.has(cfg.chartType ?? '');
  // Pivot (matriz) só vale em gráfico básico com Eixo X e uma 2ª dimensão escolhida.
  const isPivot = cfg.visualization === 'chart' && !isAdvanced && !!cfg.groupBy && !!cfg.groupBy2;

  // Monta a AST da consulta a partir da config atual.
  const spec = useMemo(() => ({
    source: cfg.source,
    aggregation: cfg.aggregation,
    measure: cfg.aggregation === 'count' ? null : cfg.measure,
    groupBy: cfg.groupBy,
    groupBy2: isPivot ? cfg.groupBy2 : null,
    filters: cfg.filters,
  }), [cfg, isPivot]);

  const specReady = !!source && (cfg.aggregation === 'count' || !!cfg.measure);

  // Roda o preview com um pequeno debounce sempre que a consulta muda.
  useEffect(() => {
    if (!specReady) { setRows([]); return; }
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);
    const t = setTimeout(() => {
      apiRunAnalyticsQuery({ ...spec, mode: 'aggregate' })
        .then((res) => { if (!cancelled && res.mode === 'aggregate') setRows(res.rows); })
        .catch((err) => { if (!cancelled) setPreviewError(err?.message ?? 'Erro na consulta'); })
        .finally(() => { if (!cancelled) setPreviewLoading(false); });
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [spec, specReady]);

  // Série pro gráfico / seletor de valor.
  const series: SeriesPoint[] = useMemo(
    () => rows.map((r) => ({ key: String(r.key ?? ''), label: labelForKey(groupByField, r.key), value: r.value })),
    [rows, groupByField]
  );

  // Matriz do pivot (barra agrupada) quando há 2ª dimensão.
  const matrix = useMemo(
    () => (isPivot ? pivotRowsToMatrix(rows, (k) => labelForKey(groupByField, k), (k) => labelForKey(groupBy2Field, k)) : null),
    [isPivot, rows, groupByField, groupBy2Field]
  );

  const previewValue = useMemo(() => {
    if (cfg.visualization !== 'number') return null;
    if (cfg.groupBy) {
      const hit = rows.find((r) => String(r.key ?? '') === (cfg.groupValue ?? ''));
      return hit ? hit.value : null;
    }
    return rows.length ? rows[0].value : 0;
  }, [cfg.visualization, cfg.groupBy, cfg.groupValue, rows]);

  // ── setters que mantêm a config coerente ───────────────────────────────────────────────
  const setSource = (key: string) => {
    const s = catalog?.sources.find((x) => x.key === key);
    setCfg(() => ({ ...blankCatalogConfig(), source: key, measureLabel: s?.countLabel ?? 'Registros' }));
    setDetailRows(null);
  };
  const setAggregation = (aggregation: Aggregation) => {
    setCfg((prev) => {
      if (aggregation === 'count') {
        return { ...prev, aggregation, measure: null, unit: 'count', measureLabel: source?.countLabel ?? 'Registros' };
      }
      const m = measures.find((x) => x.key === prev.measure) ?? measures[0];
      return {
        ...prev, aggregation,
        measure: m?.key ?? null,
        unit: (m?.unit ?? null) as FieldUnit | null,
        measureLabel: m?.label ?? '',
      };
    });
  };
  const setMeasure = (key: string) => {
    const m = measures.find((x) => x.key === key);
    setCfg((prev) => ({ ...prev, measure: key, unit: (m?.unit ?? null) as FieldUnit | null, measureLabel: m?.label ?? '' }));
  };

  const canSave = name.trim().length > 0
    && specReady
    && (cfg.visualization !== 'chart' || !!cfg.chartType)
    && !(cfg.visualization === 'number' && cfg.groupBy && !cfg.groupValue)
    // Gráfico avançado: exige Eixo X e o nº de campos do tipo.
    && (!isAdvanced || (!!cfg.groupBy && (cfg.measures ?? []).filter(Boolean).length >= ADV_MIN[cfg.chartType ?? '']));

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      // Sanitiza: avançado não usa pivot; básico não carrega measures.
      const catalog = {
        ...cfg,
        groupBy2: isAdvanced ? null : cfg.groupBy2,
        measures: isAdvanced ? (cfg.measures ?? []).filter(Boolean) : undefined,
      };
      const config = { ...EMPTY_CONFIG, engine: 'catalog' as const, catalog };
      const payload = { name: name.trim(), icon, color, config, shared };
      if (editing) {
        await apiUpdateCustomIndicator(editing.id, payload);
        toast.success('Indicador atualizado');
      } else {
        await apiCreateCustomIndicator(payload);
        toast.success('Indicador criado');
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar indicador');
    } finally {
      setSaving(false);
    }
  };

  const loadDetail = async () => {
    if (!specReady) return;
    setDetailLoading(true);
    try {
      const res = await apiRunAnalyticsQuery({ ...spec, mode: 'detail', limit: 100 });
      if (res.mode === 'detail') setDetailRows(res.rows);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao carregar as linhas');
    } finally {
      setDetailLoading(false);
    }
  };

  const PreviewIcon = INDICATOR_ICONS[icon];
  const previewClasses = COLOR_CLASSES[color];
  const fmt = (v: number | null) => (v === null ? '…' : formatCatalogValue(cfg.unit, cfg.aggregation, v));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg flex flex-col p-0 gap-0" style={{ maxHeight: '90vh' }}>
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
          <DialogTitle className="text-sm">{editing ? 'Editar indicador' : 'Novo indicador'}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Preview */}
          <div className="glass-card p-4 space-y-3">
            {previewError ? (
              <p className="text-xs text-destructive">{previewError}</p>
            ) : cfg.visualization === 'number' ? (
              <div className="flex items-center gap-3">
                <span className={cn('inline-flex p-2 rounded-lg', previewClasses.bg)}>
                  <PreviewIcon className={cn('w-4 h-4', previewClasses.color)} />
                </span>
                <div>
                  <p className="text-xl font-bold text-foreground leading-none">
                    {previewLoading ? '…' : fmt(previewValue)}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1.5">{name.trim() || 'Nome do indicador'}</p>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className={cn('inline-flex p-1.5 rounded-md', previewClasses.bg)}>
                    <PreviewIcon className={cn('w-3.5 h-3.5', previewClasses.color)} />
                  </span>
                  <p className="text-xs font-medium text-foreground">{name.trim() || 'Nome do indicador'}</p>
                </div>
                {isAdvanced ? (
                  <CatalogAdvancedChart
                    sourceKey={cfg.source}
                    sourceFields={source?.fields ?? []}
                    aggregation={cfg.aggregation}
                    measures={cfg.measures ?? []}
                    groupBy={cfg.groupBy}
                    filters={cfg.filters}
                    chartType={cfg.chartType as AdvancedChartType}
                    height={220}
                  />
                ) : series.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground py-6 text-center">
                    {previewLoading ? 'Carregando…' : 'Sem dados para esta consulta.'}
                  </p>
                ) : isPivot && matrix ? (
                  <IndicatorGroupedBarChart data={matrix} stacked={false} valueFormatter={(v) => formatCatalogValue(cfg.unit, cfg.aggregation, v)} />
                ) : (
                  <IndicatorChart
                    chartType={cfg.chartType ?? 'bar'}
                    data={series}
                    valueFormatter={(v) => formatCatalogValue(cfg.unit, cfg.aggregation, v)}
                    height={cfg.chartType === 'bar' ? Math.max(series.length * 28, 90) : 200}
                  />
                )}
              </div>
            )}
          </div>

          {/* Nome */}
          <div className="space-y-1.5">
            <Label htmlFor="cat-name" className="text-xs">Nome</Label>
            <Input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Cards em Proposta por segmento" className="h-9 text-sm" />
          </div>

          {/* Compartilhar */}
          <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
            <div>
              <Label htmlFor="cat-shared" className="text-xs">Compartilhar com todo mundo</Label>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {shared ? 'Visível pra qualquer pessoa que acessa esta tela.' : 'Privado — só você vê esse indicador.'}
              </p>
            </div>
            <Switch id="cat-shared" checked={shared} onCheckedChange={setShared} />
          </div>

          {/* Fonte */}
          <div className="space-y-1.5">
            <Label className="text-xs">Fonte de dado</Label>
            <ShadcnSelect value={cfg.source} onValueChange={setSource}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Escolha a fonte" /></SelectTrigger>
              <SelectContent>
                {catalog?.sources.map((s) => (
                  <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </ShadcnSelect>
          </div>

          {/* Visualização */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Visualização</Label>
              <ShadcnSelect
                value={cfg.visualization}
                onValueChange={(v) => setCfg((prev) => ({
                  ...prev,
                  visualization: v as 'number' | 'chart',
                  chartType: v === 'chart' ? (prev.chartType ?? 'bar') : null,
                  groupValue: null,
                }))}
              >
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="number">Número</SelectItem>
                  <SelectItem value="chart">Gráfico</SelectItem>
                </SelectContent>
              </ShadcnSelect>
            </div>
            {cfg.visualization === 'chart' && (
              <div className="space-y-1.5">
                <Label className="text-xs">Tipo de gráfico</Label>
                <ShadcnSelect value={cfg.chartType ?? 'bar'} onValueChange={(v) => setCfg((prev) => ({
                  ...prev,
                  chartType: v as CatalogChartType,
                  groupBy2: ADVANCED.has(v) ? null : prev.groupBy2, // avançado ignora pivot
                }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CHART_OPTIONS.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </ShadcnSelect>
              </div>
            )}
          </div>

          {/* Eixo Y (métrica): agregação + campo */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Eixo Y — agregação</Label>
              <ShadcnSelect value={cfg.aggregation} onValueChange={(v) => setAggregation(v as Aggregation)}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {AGG_OPTIONS.map((a) => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
                </SelectContent>
              </ShadcnSelect>
            </div>
            {cfg.aggregation !== 'count' && (
              <div className="space-y-1.5">
                <Label className="text-xs">Eixo Y — campo</Label>
                <ShadcnSelect value={cfg.measure ?? undefined} onValueChange={setMeasure}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Campo" /></SelectTrigger>
                  <SelectContent>
                    {measures.map((m) => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}
                  </SelectContent>
                </ShadcnSelect>
              </div>
            )}
          </div>

          {/* Eixo X (dimensão) + Cruzar por (pivot) */}
          <div className="space-y-1.5">
            <Label className="text-xs">Eixo X (dimensão)</Label>
            <ShadcnSelect
              value={cfg.groupBy ?? NO_GROUP}
              onValueChange={(v) => setCfg((prev) => ({ ...prev, groupBy: v === NO_GROUP ? null : v, groupBy2: v === NO_GROUP ? null : prev.groupBy2, groupValue: null }))}
            >
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_GROUP}>Nenhum (total)</SelectItem>
                {dimensions.map((d) => <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>)}
              </SelectContent>
            </ShadcnSelect>
          </div>

          {/* Cruzar por (pivot/matriz) — só em gráfico básico com Eixo X definido */}
          {cfg.visualization === 'chart' && cfg.groupBy && !isAdvanced && (
            <div className="space-y-1.5">
              <Label className="text-xs">Cruzar por (pivot — opcional)</Label>
              <ShadcnSelect
                value={cfg.groupBy2 ?? NO_GROUP}
                onValueChange={(v) => setCfg((prev) => ({ ...prev, groupBy2: v === NO_GROUP ? null : v }))}
              >
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_GROUP}>Nenhum</SelectItem>
                  {dimensions.filter((d) => d.key !== cfg.groupBy).map((d) => <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>)}
                </SelectContent>
              </ShadcnSelect>
              <p className="text-[10px] text-muted-foreground">Vira uma matriz / barra agrupada (Eixo X × esta dimensão).</p>
            </div>
          )}

          {/* Campos dos gráficos avançados (bolha/paralelas/slope/box plot) */}
          {cfg.visualization === 'chart' && cfg.groupBy && isAdvanced && (
            <AdvancedMeasurePicker
              chartType={cfg.chartType as AdvancedChartType}
              measureFields={measures}
              measures={cfg.measures ?? []}
              onChange={(m) => setCfg((prev) => ({ ...prev, measures: m }))}
            />
          )}

          {/* Selecionar valor (Número + Agrupar por) */}
          {cfg.visualization === 'number' && cfg.groupBy && (
            <div className="space-y-1.5">
              <Label className="text-xs">Selecionar valor</Label>
              <ShadcnSelect value={cfg.groupValue ?? undefined} onValueChange={(v) => setCfg((prev) => ({ ...prev, groupValue: v }))}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Escolha um valor" /></SelectTrigger>
                <SelectContent>
                  {series.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}
                </SelectContent>
              </ShadcnSelect>
              {series.length === 0 && <p className="text-[10px] text-muted-foreground">Nenhum valor disponível ainda pra essa dimensão.</p>}
            </div>
          )}

          {/* Filtros campo/operador/valor */}
          <AnalyticsFilterEditor fields={source?.fields ?? []} filters={cfg.filters} onChange={(filters) => setCfg((prev) => ({ ...prev, filters }))} />

          {/* Auditoria / drill-down */}
          <div className="space-y-2">
            <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={!specReady || detailLoading} onClick={loadDetail}>
              {detailLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Table2 className="w-3.5 h-3.5" />}
              Ver linhas por trás do número
            </Button>
            {detailRows && (
              <div className="rounded-md border border-border overflow-auto max-h-48 text-[11px]">
                <p className="px-2 py-1.5 text-muted-foreground border-b border-border sticky top-0 bg-background">
                  {detailRows.length} linha(s) {detailRows.length === 100 ? '(primeiras 100)' : ''}
                </p>
                {detailRows.length > 0 && (
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-muted-foreground">
                        {Object.keys(detailRows[0]).map((k) => <th key={k} className="px-2 py-1 font-medium">{k}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {detailRows.slice(0, 50).map((r, i) => (
                        <tr key={i} className="border-t border-border/60">
                          {Object.keys(detailRows[0]).map((k) => <td key={k} className="px-2 py-1">{String(r[k] ?? '')}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>

          {/* Ícone */}
          <div className="space-y-1.5">
            <Label className="text-xs">Ícone</Label>
            <div className="flex flex-wrap gap-1.5">
              {ICON_OPTIONS.map((opt) => {
                const Icon = INDICATOR_ICONS[opt];
                return (
                  <button key={opt} type="button" onClick={() => setIcon(opt)}
                    className={cn('w-8 h-8 rounded-md border flex items-center justify-center transition-colors',
                      icon === opt ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40')}>
                    <Icon className="w-4 h-4 text-foreground" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cor */}
          <div className="space-y-1.5">
            <Label className="text-xs">Cor</Label>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_OPTIONS.map((opt) => (
                <button key={opt} type="button" onClick={() => setColor(opt)}
                  className={cn('w-8 h-8 rounded-md border flex items-center justify-center transition-colors',
                    COLOR_CLASSES[opt].bg, color === opt ? 'ring-2 ring-offset-1 ring-primary' : '')}>
                  {color === opt && <span className={cn('w-2 h-2 rounded-full', COLOR_CLASSES[opt].color, 'bg-current')} />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-border shrink-0">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button size="sm" disabled={!canSave || saving} onClick={handleSave}>
            {saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Criar indicador'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
