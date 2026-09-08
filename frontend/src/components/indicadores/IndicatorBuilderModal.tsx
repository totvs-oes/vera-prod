import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select as ShadcnSelect, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { MultiSelectFilter } from '@/components/dashboard/MultiSelectFilter';
import { DateRangeFilter } from '@/components/dashboard/DateRangeFilter';
import { cn } from '@/lib/utils';
import { usePipeline } from '@/context/PipelineContext';
import { apiCreateCustomIndicator, apiUpdateCustomIndicator, apiGetEstimates } from '@/lib/api';
import { PIPELINE_BLOCKS } from '@/types/pipeline';
import {
  CustomIndicator, CustomIndicatorConfig, IndicatorSource, IndicatorAggregation, IndicatorField,
  IndicatorVisualization, GroupByDimension, ChartType,
  EMPTY_CONFIG, FIELD_LABELS, TEMPERATURE_LABELS, GROUP_BY_LABELS, CHART_TYPE_LABELS, CHART_TYPE_HINTS,
  ICON_OPTIONS, COLOR_OPTIONS, COLOR_CLASSES, IconOption, ColorOption,
  formatIndicatorValue,
} from '@/types/customIndicator';
import { INDICATOR_ICONS } from '@/lib/custom-indicator-icons';
import { calculateCustomIndicator, calculateCustomIndicatorSeries } from '@/lib/custom-indicator-engine';
import { IndicatorChart } from './IndicatorChart';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
  editing: CustomIndicator | null;
  canViewFinancial: boolean;
}

const SOURCE_OPTIONS: { value: IndicatorSource; label: string; hint: string }[] = [
  { value: 'cards', label: 'Cards do Pipeline', hint: 'Contagem de clientes no funil' },
  { value: 'estimates', label: 'Estimativas financeiras', hint: 'Valores da Calculadora de Viabilidade' },
];

const VISUALIZATION_OPTIONS: { value: IndicatorVisualization; label: string; hint: string }[] = [
  { value: 'number', label: 'Número', hint: 'Um valor grande, tipo os indicadores da Home' },
  { value: 'chart', label: 'Gráfico', hint: 'Barra, quebrada por bloco, temperatura, segmento ou mês' },
];

const GROUP_BY_OPTIONS: GroupByDimension[] = ['block', 'temperature', 'segment', 'month'];
const CHART_TYPE_OPTIONS: ChartType[] = ['bar', 'pie', 'line', 'treemap'];

const AGGREGATION_OPTIONS: Record<IndicatorSource, { value: IndicatorAggregation; label: string }[]> = {
  cards: [
    { value: 'count', label: 'Contagem' },
    { value: 'percent', label: 'Percentual' },
  ],
  estimates: [
    { value: 'count', label: 'Contagem' },
    { value: 'sum', label: 'Soma' },
    { value: 'avg', label: 'Média' },
    { value: 'percent', label: 'Percentual' },
  ],
};

export function IndicatorBuilderModal({ open, onOpenChange, onSaved, editing, canViewFinancial }: Props) {
  const { cards, columns } = usePipeline();

  const [name, setName] = useState(editing?.name ?? '');
  const [icon, setIcon] = useState<IconOption>((editing?.icon as IconOption) ?? ICON_OPTIONS[0]);
  const [color, setColor] = useState<ColorOption>((editing?.color as ColorOption) ?? COLOR_OPTIONS[0]);
  const [config, setConfig] = useState<CustomIndicatorConfig>(() => {
    const base = editing?.config ?? EMPTY_CONFIG;
    // Indicadores salvos antes do tipo de gráfico existir têm `chartType` ausente — cai pra "Barra".
    return base.visualization === 'chart' && !base.chartType ? { ...base, chartType: 'bar' } : base;
  });
  const [saving, setSaving] = useState(false);

  // Preview ao vivo: busca estimativas só quando a fonte escolhida precisa delas.
  const [estimates, setEstimates] = useState<any[]>([]);
  const [estimatesLoaded, setEstimatesLoaded] = useState(false);
  useEffect(() => {
    if (config.source !== 'estimates' || estimatesLoaded) return;
    apiGetEstimates().then(rows => { setEstimates(rows); setEstimatesLoaded(true); }).catch(() => {});
  }, [config.source, estimatesLoaded]);

  const segments = useMemo(() => {
    const set = new Set<string>();
    cards.forEach(c => { if (c.segmento) set.add(c.segmento); });
    return Array.from(set).sort();
  }, [cards]);

  const previewValue = useMemo(() => {
    if (config.visualization !== 'number') return null;
    if (config.source === 'estimates' && !estimatesLoaded) return null;
    return calculateCustomIndicator(config, { cards, columns, estimates });
  }, [config, cards, columns, estimates, estimatesLoaded]);

  const previewSeries = useMemo(() => {
    if (config.visualization !== 'chart' || !config.groupBy) return [];
    if (config.source === 'estimates' && !estimatesLoaded) return [];
    return calculateCustomIndicatorSeries(config, { cards, columns, estimates });
  }, [config, cards, columns, estimates, estimatesLoaded]);

  const setSource = (source: IndicatorSource) => {
    const validAggs = AGGREGATION_OPTIONS[source].map(a => a.value);
    setConfig(prev => ({
      ...prev,
      source,
      aggregation: validAggs.includes(prev.aggregation) ? prev.aggregation : 'count',
      field: source === 'estimates' ? prev.field : null,
    }));
  };

  const setAggregation = (aggregation: IndicatorAggregation) => {
    setConfig(prev => ({
      ...prev,
      aggregation,
      field: aggregation === 'sum' || aggregation === 'avg' ? (prev.field ?? 'recorrenteComMargem') : null,
    }));
  };

  const setVisualization = (visualization: IndicatorVisualization) => {
    setConfig(prev => ({
      ...prev,
      visualization,
      groupBy: visualization === 'chart' ? (prev.groupBy ?? 'block') : null,
      chartType: visualization === 'chart' ? (prev.chartType ?? 'bar') : null,
    }));
  };

  const needsField = config.source === 'estimates' && (config.aggregation === 'sum' || config.aggregation === 'avg');
  const needsGroupBy = config.visualization === 'chart';
  const canSave = name.trim().length > 0 && (!needsField || !!config.field) && (!needsGroupBy || (!!config.groupBy && !!config.chartType));

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const payload = { name: name.trim(), icon, color, config };
      if (editing) {
        await apiUpdateCustomIndicator(editing.id, payload);
        toast.success('Indicador atualizado');
      } else {
        await apiCreateCustomIndicator(payload);
        toast.success('Indicador criado');
      }
      onSaved();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao salvar indicador');
    } finally {
      setSaving(false);
    }
  };

  const PreviewIcon = INDICATOR_ICONS[icon];
  const previewClasses = COLOR_CLASSES[color];

  const formatPreview = (v: number | null) => v === null ? '…' : formatIndicatorValue(config.aggregation, config.field, v);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg flex flex-col p-0 gap-0" style={{ maxHeight: '88vh' }}>
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
          <DialogTitle className="text-sm">{editing ? 'Editar indicador' : 'Novo indicador'}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Preview */}
          <div className="glass-card p-4 space-y-3">
            {config.visualization === 'number' ? (
              <div className="flex items-center gap-3">
                <span className={cn('inline-flex p-2 rounded-lg', previewClasses.bg)}>
                  <PreviewIcon className={cn('w-4 h-4', previewClasses.color)} />
                </span>
                <div>
                  <p className="text-xl font-bold text-foreground leading-none">{formatPreview(previewValue)}</p>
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
                <IndicatorChart
                  chartType={config.chartType}
                  data={previewSeries}
                  valueFormatter={v => formatIndicatorValue(config.aggregation, config.field, v)}
                  height={config.chartType === 'bar' ? Math.max(previewSeries.length * 28, 90) : 200}
                />
              </div>
            )}
          </div>

          {/* Nome */}
          <div className="space-y-1.5">
            <Label htmlFor="indicator-name" className="text-xs">Nome</Label>
            <Input id="indicator-name" value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: Leads quentes na Proposta" className="h-9 text-sm" />
          </div>

          {/* Tipo de visualização */}
          <div className="space-y-1.5">
            <Label className="text-xs">Visualização</Label>
            <div className="grid grid-cols-2 gap-2">
              {VISUALIZATION_OPTIONS.map(opt => {
                const active = config.visualization === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setVisualization(opt.value)}
                    className={cn(
                      'text-left rounded-md border px-3 py-2 transition-colors',
                      active ? 'border-primary/60 bg-primary/5' : 'border-border hover:border-primary/40'
                    )}
                  >
                    <p className="text-xs font-medium text-foreground">{opt.label}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fonte de dado */}
          <div className="space-y-1.5">
            <Label className="text-xs">Fonte de dado</Label>
            <div className="grid grid-cols-2 gap-2">
              {SOURCE_OPTIONS.map(opt => {
                const disabled = opt.value === 'estimates' && !canViewFinancial;
                const active = config.source === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSource(opt.value)}
                    className={cn(
                      'text-left rounded-md border px-3 py-2 transition-colors',
                      disabled ? 'opacity-40 cursor-not-allowed border-border' :
                      active ? 'border-primary/60 bg-primary/5' : 'border-border hover:border-primary/40'
                    )}
                  >
                    <p className="text-xs font-medium text-foreground">{opt.label}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{disabled ? 'Sem acesso a dados financeiros' : opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {needsGroupBy && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Tipo de gráfico</Label>
                <ShadcnSelect value={config.chartType ?? undefined} onValueChange={v => setConfig(prev => ({ ...prev, chartType: v as ChartType }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CHART_TYPE_OPTIONS.map(t => (
                      <SelectItem key={t} value={t}>{CHART_TYPE_LABELS[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </ShadcnSelect>
                <p className="text-[10px] text-muted-foreground">{config.chartType ? CHART_TYPE_HINTS[config.chartType] : ''}</p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Agrupar por</Label>
                <ShadcnSelect value={config.groupBy ?? undefined} onValueChange={v => setConfig(prev => ({ ...prev, groupBy: v as GroupByDimension }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {GROUP_BY_OPTIONS.map(g => (
                      <SelectItem key={g} value={g}>{GROUP_BY_LABELS[g]}</SelectItem>
                    ))}
                  </SelectContent>
                </ShadcnSelect>
              </div>
            </div>
          )}

          {/* Agregação + campo */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Agregação</Label>
              <ShadcnSelect value={config.aggregation} onValueChange={v => setAggregation(v as IndicatorAggregation)}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {AGGREGATION_OPTIONS[config.source].map(a => (
                    <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                  ))}
                </SelectContent>
              </ShadcnSelect>
            </div>
            {needsField && (
              <div className="space-y-1.5">
                <Label className="text-xs">Campo</Label>
                <ShadcnSelect value={config.field ?? undefined} onValueChange={v => setConfig(prev => ({ ...prev, field: v as IndicatorField }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(FIELD_LABELS) as IndicatorField[]).map(f => (
                      <SelectItem key={f} value={f}>{FIELD_LABELS[f]}</SelectItem>
                    ))}
                  </SelectContent>
                </ShadcnSelect>
              </div>
            )}
          </div>

          {/* Filtros */}
          <div className="space-y-1.5">
            <Label className="text-xs">Filtros (opcionais)</Label>
            <div className="grid grid-cols-2 gap-2">
              <MultiSelectFilter
                label="Bloco"
                options={PIPELINE_BLOCKS.map(b => ({ value: b.key, label: b.name }))}
                selected={config.filters.blocks}
                onChange={blocks => setConfig(prev => ({ ...prev, filters: { ...prev.filters, blocks: blocks as any } }))}
                searchable={false}
              />
              <MultiSelectFilter
                label="Temperatura"
                options={Object.entries(TEMPERATURE_LABELS).map(([value, label]) => ({ value, label }))}
                selected={config.filters.temperature}
                onChange={temperature => setConfig(prev => ({ ...prev, filters: { ...prev.filters, temperature: temperature as any } }))}
                searchable={false}
              />
              <MultiSelectFilter
                label="Segmento"
                options={segments.map(s => ({ value: s, label: s }))}
                selected={config.filters.segments}
                onChange={values => setConfig(prev => ({ ...prev, filters: { ...prev.filters, segments: values } }))}
              />
              <DateRangeFilter
                label="Período"
                from={config.filters.dateFrom ? new Date(config.filters.dateFrom) : null}
                to={config.filters.dateTo ? new Date(config.filters.dateTo) : null}
                onChange={(from, to) => setConfig(prev => ({
                  ...prev,
                  filters: { ...prev.filters, dateFrom: from ? from.toISOString() : null, dateTo: to ? to.toISOString() : null },
                }))}
              />
            </div>
          </div>

          {/* Aparência */}
          <div className="space-y-1.5">
            <Label className="text-xs">Ícone</Label>
            <div className="flex flex-wrap gap-1.5">
              {ICON_OPTIONS.map(opt => {
                const Icon = INDICATOR_ICONS[opt];
                const active = icon === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setIcon(opt)}
                    className={cn(
                      'w-8 h-8 rounded-md border flex items-center justify-center transition-colors',
                      active ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40'
                    )}
                  >
                    <Icon className="w-4 h-4 text-foreground" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Cor</Label>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_OPTIONS.map(opt => {
                const active = color === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setColor(opt)}
                    className={cn(
                      'w-8 h-8 rounded-md border flex items-center justify-center transition-colors',
                      COLOR_CLASSES[opt].bg,
                      active ? 'ring-2 ring-offset-1 ring-primary' : ''
                    )}
                  >
                    {active && <span className={cn('w-2 h-2 rounded-full', COLOR_CLASSES[opt].color, 'bg-current')} />}
                  </button>
                );
              })}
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
