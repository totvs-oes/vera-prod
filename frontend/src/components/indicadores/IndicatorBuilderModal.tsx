import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select as ShadcnSelect, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { MultiSelectFilter } from '@/components/dashboard/MultiSelectFilter';
import { DateRangeFilter } from '@/components/dashboard/DateRangeFilter';
import { AtivoFilterSelect } from './AtivoFilterSelect';
import { cn } from '@/lib/utils';
import { usePipeline } from '@/context/PipelineContext';
import { apiCreateCustomIndicator, apiUpdateCustomIndicator, apiGetEstimates } from '@/lib/api';
import { PIPELINE_BLOCKS } from '@/types/pipeline';
import {
  CustomIndicator, CustomIndicatorConfig, IndicatorSource, IndicatorAggregation, IndicatorField,
  IndicatorVisualization, GroupByDimension, ChartType,
  EMPTY_CONFIG, EMPTY_FILTERS, FIELD_LABELS, GROUP_BY_LABELS, CHART_TYPE_LABELS, CHART_TYPE_HINTS,
  TEMPERATURE_LABELS, ICON_OPTIONS, COLOR_OPTIONS, COLOR_CLASSES, IconOption, ColorOption,
  formatIndicatorValue,
} from '@/types/customIndicator';
import { INDICATOR_ICONS } from '@/lib/custom-indicator-icons';
import {
  calculateCustomIndicatorSeries, calculateCustomIndicatorMatrix, calculateCustomIndicatorBubble,
  calculateCustomIndicatorParallel, calculateCustomIndicatorSlope, calculateCustomIndicatorBoxPlot,
  resolveIndicatorValue,
} from '@/lib/custom-indicator-engine';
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

const GROUP_BY_OPTIONS: GroupByDimension[] = [
  'block', 'stage', 'temperature', 'priority', 'technology', 'segment', 'responsible', 'month',
];
// Sentinela pro Select — Radix não aceita item com value vazio, então "sem agrupamento"
// (config.groupBy = null) usa essa string e é convertida na hora de salvar.
const NO_GROUP_BY = '__none__';
const NO_BREAKDOWN = '__none__';
// Bolha e coordenadas paralelas dependem de campos numéricos (Eixo X/Y/Tamanho, eixos) que só
// existem na fonte "Estimativas financeiras" — Cards do Pipeline não tem "Campo" pra oferecer.
const CHART_TYPE_OPTIONS_BY_SOURCE: Record<IndicatorSource, ChartType[]> = {
  cards: ['bar', 'pie', 'line', 'treemap'],
  estimates: ['bar', 'pie', 'line', 'treemap', 'bubble', 'parallel', 'slope', 'boxplot'],
};
const PARALLEL_FIELD_MIN = 3;
const PARALLEL_FIELD_MAX = 6;

// Config extra específica de cada tipo de gráfico — zera a de um tipo ao trocar pra outro (ou
// ao trocar a fonte de um jeito que invalide o tipo atual), pra nunca salvar estado obsoleto.
function chartExtrasFor(chartType: ChartType | null, prev: CustomIndicatorConfig) {
  return {
    breakdownBy: chartType === 'bar' ? prev.breakdownBy : null,
    stacked: chartType === 'bar' ? prev.stacked : false,
    bubbleXField: chartType === 'bubble' ? prev.bubbleXField : null,
    bubbleYField: chartType === 'bubble' ? prev.bubbleYField : null,
    bubbleSizeField: chartType === 'bubble' ? prev.bubbleSizeField : null,
    parallelFields: chartType === 'parallel' ? prev.parallelFields : [],
    slopeFieldA: chartType === 'slope' ? prev.slopeFieldA : null,
    slopeFieldB: chartType === 'slope' ? prev.slopeFieldB : null,
  };
}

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
  // Privado por padrão — só marca compartilhado se a pessoa pedir explicitamente.
  const [shared, setShared] = useState(editing?.shared ?? false);
  const [config, setConfig] = useState<CustomIndicatorConfig>(() => {
    const base = editing?.config ?? EMPTY_CONFIG;
    return {
      ...base,
      // Indicadores salvos antes do tipo de gráfico, do filtro por indicador, ou do filtro de
      // Ativo/Inativo existirem têm esses campos ausentes — cai pro padrão em vez de quebrar.
      chartType: base.visualization === 'chart' && !base.chartType ? 'bar' : base.chartType,
      filters: { ...EMPTY_FILTERS, ...base.filters },
      breakdownBy: base.breakdownBy ?? null,
      stacked: base.stacked ?? false,
      bubbleXField: base.bubbleXField ?? null,
      bubbleYField: base.bubbleYField ?? null,
      bubbleSizeField: base.bubbleSizeField ?? null,
      parallelFields: base.parallelFields ?? [],
      slopeFieldA: base.slopeFieldA ?? null,
      slopeFieldB: base.slopeFieldB ?? null,
    };
  });
  const [saving, setSaving] = useState(false);

  const segments = useMemo(() => {
    const set = new Set<string>();
    cards.forEach(c => { if (c.segmento) set.add(c.segmento); });
    return Array.from(set).sort();
  }, [cards]);

  // Preview ao vivo: busca estimativas só quando a fonte escolhida precisa delas.
  const [estimates, setEstimates] = useState<any[]>([]);
  const [estimatesLoaded, setEstimatesLoaded] = useState(false);
  useEffect(() => {
    if (config.source !== 'estimates' || estimatesLoaded) return;
    apiGetEstimates().then(rows => { setEstimates(rows); setEstimatesLoaded(true); }).catch(() => {});
  }, [config.source, estimatesLoaded]);

  // Preview sem filtro — os filtros agora são globais da tela "Meus Indicadores", não fazem
  // mais parte da config de cada indicador. Calculada sempre (não só pro Gráfico), porque
  // também alimenta o seletor "Selecionar valor" do modo Número quando há Agrupar por.
  const previewSeries = useMemo(() => {
    if (config.source === 'estimates' && !estimatesLoaded) return [];
    return calculateCustomIndicatorSeries(config, EMPTY_FILTERS, { cards, columns, estimates });
  }, [config, cards, columns, estimates, estimatesLoaded]);

  const previewValue = useMemo(() => {
    if (config.visualization !== 'number') return null;
    if (config.source === 'estimates' && !estimatesLoaded) return null;
    return resolveIndicatorValue(config, EMPTY_FILTERS, { cards, columns, estimates }, previewSeries);
  }, [config, cards, columns, estimates, estimatesLoaded, previewSeries]);

  // Matriz (multi-set/empilhado) — só calculada quando tem "Quebrar por" setado (bar chart).
  const previewMatrix = useMemo(() => {
    if (!config.breakdownBy) return null;
    if (config.source === 'estimates' && !estimatesLoaded) return null;
    return calculateCustomIndicatorMatrix(config, EMPTY_FILTERS, { cards, columns, estimates });
  }, [config, cards, columns, estimates, estimatesLoaded]);

  // Bolha — só calculada quando o tipo de gráfico é "Bolha".
  const previewBubble = useMemo(() => {
    if (config.chartType !== 'bubble') return null;
    if (config.source === 'estimates' && !estimatesLoaded) return null;
    return calculateCustomIndicatorBubble(config, EMPTY_FILTERS, { cards, columns, estimates });
  }, [config, cards, columns, estimates, estimatesLoaded]);

  // Coordenadas paralelas — só calculada quando o tipo de gráfico é "Coordenadas paralelas".
  const previewParallel = useMemo(() => {
    if (config.chartType !== 'parallel') return null;
    if (config.source === 'estimates' && !estimatesLoaded) return null;
    return calculateCustomIndicatorParallel(config, EMPTY_FILTERS, { cards, columns, estimates });
  }, [config, cards, columns, estimates, estimatesLoaded]);

  // Slope — só calculada quando o tipo de gráfico é "Slope".
  const previewSlope = useMemo(() => {
    if (config.chartType !== 'slope') return null;
    if (config.source === 'estimates' && !estimatesLoaded) return null;
    return calculateCustomIndicatorSlope(config, EMPTY_FILTERS, { cards, columns, estimates });
  }, [config, cards, columns, estimates, estimatesLoaded]);

  // Box plot — só calculado quando o tipo de gráfico é "Box plot".
  const previewBoxPlot = useMemo(() => {
    if (config.chartType !== 'boxplot') return null;
    if (config.source === 'estimates' && !estimatesLoaded) return null;
    return calculateCustomIndicatorBoxPlot(config, EMPTY_FILTERS, { cards, columns, estimates });
  }, [config, cards, columns, estimates, estimatesLoaded]);

  // Campo aparece pra qualquer agregação quando a fonte é financeira — em Contagem ele é só
  // informativo (não muda a conta, que continua sendo "quantos clientes bateram no filtro").
  // Bolha/Coordenadas paralelas têm seletores de campo próprios (Eixo X/Y/Tamanho, eixos), não
  // usam o "Campo" genérico — então ele fica escondido pra esses dois tipos.
  const fieldNeededFor = (source: IndicatorSource) => source === 'estimates';

  const setSource = (source: IndicatorSource) => {
    const validAggs = AGGREGATION_OPTIONS[source].map(a => a.value);
    const validChartTypes = CHART_TYPE_OPTIONS_BY_SOURCE[source];
    setConfig(prev => {
      const chartType = prev.chartType && validChartTypes.includes(prev.chartType)
        ? prev.chartType
        : (prev.visualization === 'chart' ? 'bar' : null);
      return {
        ...prev,
        source,
        aggregation: validAggs.includes(prev.aggregation) ? prev.aggregation : 'count',
        field: fieldNeededFor(source) ? (prev.field ?? 'recorrenteComMargem') : null,
        chartType,
        ...chartExtrasFor(chartType, prev),
      };
    });
  };

  const setAggregation = (aggregation: IndicatorAggregation) => {
    setConfig(prev => ({
      ...prev,
      aggregation,
      field: fieldNeededFor(prev.source) ? (prev.field ?? 'recorrenteComMargem') : null,
    }));
  };

  const setVisualization = (visualization: IndicatorVisualization) => {
    setConfig(prev => ({
      ...prev,
      visualization,
      chartType: visualization === 'chart' ? (prev.chartType ?? 'bar') : null,
      // "Agrupar por" agora vale pros dois modos (Gráfico: quebra a série; Número: escolhe um
      // valor específico) — só o valor escolhido perde sentido ao trocar de modo.
      groupValue: null,
    }));
  };

  const isChart = config.visualization === 'chart';
  // Bolha/paralelas/slope têm seletores de campo próprios (Eixo X/Y/Tamanho, eixos, Ponto A/B)
  // — não usam o "Campo" genérico. Box plot é o oposto: usa o "Campo" genérico igual Número/
  // Barra, só não usa "Agregação" (mostra a distribuição inteira, não resume pra 1 número).
  const usesMultiField = isChart && (config.chartType === 'bubble' || config.chartType === 'parallel' || config.chartType === 'slope');
  const isBoxPlot = isChart && config.chartType === 'boxplot';
  const needsField = fieldNeededFor(config.source) && !usesMultiField;
  const needsAggregation = !isBoxPlot;
  // Só Soma, Média e Percentual dependem do Campo pra calcular — em Contagem ele é opcional,
  // exceto no Box plot, que sempre precisa do Campo (não tem "Agregação" pra cair em Contagem).
  const fieldRequired = needsField && (isBoxPlot || config.aggregation !== 'count');
  const needsGroupValue = config.visualization === 'number' && !!config.groupBy;
  // Bolha precisa dos 3 eixos; coordenadas paralelas precisam de 3 a 6 campos; slope precisa
  // dos 2 pontos — os outros tipos só precisam do chartType em si (Box plot já é coberto pelo
  // fieldRequired acima, então cai no `true` do fim).
  const chartConfigValid = !isChart ? true : (
    !config.chartType ? false :
    config.chartType === 'bubble' ? !!(config.bubbleXField && config.bubbleYField && config.bubbleSizeField) :
    config.chartType === 'parallel' ? config.parallelFields.length >= PARALLEL_FIELD_MIN && config.parallelFields.length <= PARALLEL_FIELD_MAX :
    config.chartType === 'slope' ? !!(config.slopeFieldA && config.slopeFieldB) :
    true
  );
  const canSave = name.trim().length > 0
    && (!fieldRequired || !!config.field)
    && chartConfigValid
    && (!needsGroupValue || !!config.groupValue);

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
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
                  matrixData={previewMatrix}
                  stacked={config.stacked}
                  bubbleData={previewBubble}
                  bubbleXField={config.bubbleXField}
                  bubbleYField={config.bubbleYField}
                  bubbleSizeField={config.bubbleSizeField}
                  parallelData={previewParallel}
                  slopeData={previewSlope}
                  slopeFieldA={config.slopeFieldA}
                  slopeFieldB={config.slopeFieldB}
                  boxPlotData={previewBoxPlot}
                  field={config.field}
                  aggregation={config.aggregation}
                  valueFormatter={v => formatIndicatorValue(config.aggregation, config.field, v)}
                  height={
                    config.chartType === 'bar' && !previewMatrix ? Math.max(previewSeries.length * 28, 90) :
                    config.chartType === 'bubble' || config.chartType === 'parallel' || config.chartType === 'slope' || config.chartType === 'boxplot' ? 240 :
                    200
                  }
                />
              </div>
            )}
          </div>

          {/* Nome */}
          <div className="space-y-1.5">
            <Label htmlFor="indicator-name" className="text-xs">Nome</Label>
            <Input id="indicator-name" value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: Leads quentes na Proposta" className="h-9 text-sm" />
          </div>

          {/* Compartilhar — privado por padrão, só quem criou vê */}
          <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
            <div>
              <Label htmlFor="indicator-shared" className="text-xs">Compartilhar com todo mundo</Label>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {shared ? 'Visível pra qualquer pessoa que acessa esta tela.' : 'Privado — só você vê esse indicador.'}
              </p>
            </div>
            <Switch id="indicator-shared" checked={shared} onCheckedChange={setShared} />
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

          {/* Agrupar por — vale pros dois modos: no Gráfico quebra a série, no Número deixa
              escolher um valor específico logo abaixo ("Selecionar valor"). */}
          <div className="space-y-3">
            <div className={cn('grid gap-3', isChart ? 'grid-cols-2' : 'grid-cols-1')}>
              {isChart && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Tipo de gráfico</Label>
                  <ShadcnSelect
                    value={config.chartType ?? undefined}
                    onValueChange={v => setConfig(prev => ({
                      ...prev,
                      chartType: v as ChartType,
                      // Config extra (Quebrar por/Empilhado, eixos de bolha, eixos paralelos) só
                      // vale pro tipo de gráfico dono dela — trocando de tipo, zera a de antes.
                      ...chartExtrasFor(v as ChartType, prev),
                    }))}
                  >
                    <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CHART_TYPE_OPTIONS_BY_SOURCE[config.source].map(t => (
                        <SelectItem key={t} value={t}>{CHART_TYPE_LABELS[t]}</SelectItem>
                      ))}
                    </SelectContent>
                  </ShadcnSelect>
                  <p className="text-[10px] text-muted-foreground">{config.chartType ? CHART_TYPE_HINTS[config.chartType] : ''}</p>
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-xs">Agrupar por</Label>
                <ShadcnSelect
                  value={config.groupBy ?? NO_GROUP_BY}
                  onValueChange={v => {
                    const groupBy = v === NO_GROUP_BY ? null : v as GroupByDimension;
                    setConfig(prev => ({
                      ...prev,
                      groupBy,
                      groupValue: null,
                      // "Quebrar por" não pode repetir a dimensão de "Agrupar por" — se a troca
                      // colidir, limpa em vez de deixar um estado inválido salvo.
                      breakdownBy: prev.breakdownBy === groupBy ? null : prev.breakdownBy,
                    }));
                  }}
                >
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_GROUP_BY}>Nenhum (total)</SelectItem>
                    {GROUP_BY_OPTIONS.map(g => (
                      <SelectItem key={g} value={g}>{GROUP_BY_LABELS[g]}</SelectItem>
                    ))}
                  </SelectContent>
                </ShadcnSelect>
              </div>
            </div>

            {isChart && config.chartType === 'bar' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Quebrar por</Label>
                  <ShadcnSelect
                    value={config.breakdownBy ?? NO_BREAKDOWN}
                    onValueChange={v => setConfig(prev => ({
                      ...prev,
                      breakdownBy: v === NO_BREAKDOWN ? null : v as GroupByDimension,
                      stacked: v === NO_BREAKDOWN ? false : prev.stacked,
                    }))}
                  >
                    <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_BREAKDOWN}>Nenhum</SelectItem>
                      {GROUP_BY_OPTIONS.filter(g => g !== config.groupBy).map(g => (
                        <SelectItem key={g} value={g}>{GROUP_BY_LABELS[g]}</SelectItem>
                      ))}
                    </SelectContent>
                  </ShadcnSelect>
                  <p className="text-[10px] text-muted-foreground">Uma segunda dimensão vira multi-set ou barra empilhada.</p>
                </div>
                {config.breakdownBy && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Formato</Label>
                    <div className="flex items-center justify-between rounded-md border border-border px-3 h-9">
                      <Label htmlFor="indicator-stacked" className="text-xs font-normal">Empilhado</Label>
                      <Switch
                        id="indicator-stacked"
                        checked={config.stacked}
                        onCheckedChange={stacked => setConfig(prev => ({ ...prev, stacked }))}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {isChart && config.chartType === 'bubble' && (
              <div className="space-y-1.5">
                <Label className="text-xs">Eixos da bolha</Label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    ['bubbleXField', 'Eixo X'],
                    ['bubbleYField', 'Eixo Y'],
                    ['bubbleSizeField', 'Tamanho'],
                  ] as const).map(([key, label]) => (
                    <div key={key} className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">{label}</Label>
                      <ShadcnSelect
                        value={config[key] ?? undefined}
                        onValueChange={v => setConfig(prev => ({ ...prev, [key]: v as IndicatorField }))}
                      >
                        <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Campo" /></SelectTrigger>
                        <SelectContent>
                          {(Object.keys(FIELD_LABELS) as IndicatorField[]).map(f => (
                            <SelectItem key={f} value={f}>{FIELD_LABELS[f]}</SelectItem>
                          ))}
                        </SelectContent>
                      </ShadcnSelect>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Uma bolha por grupo de "Agrupar por" (ou uma só, com "Nenhum"). Cada eixo usa a Agregação escolhida abaixo.
                </p>
              </div>
            )}

            {isChart && config.chartType === 'parallel' && (
              <div className="space-y-1.5">
                <Label className="text-xs">Eixos (escolha de {PARALLEL_FIELD_MIN} a {PARALLEL_FIELD_MAX})</Label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(FIELD_LABELS) as IndicatorField[]).map(f => {
                    const active = config.parallelFields.includes(f);
                    const atMax = config.parallelFields.length >= PARALLEL_FIELD_MAX;
                    return (
                      <button
                        key={f}
                        type="button"
                        disabled={!active && atMax}
                        onClick={() => setConfig(prev => ({
                          ...prev,
                          parallelFields: prev.parallelFields.includes(f)
                            ? prev.parallelFields.filter(x => x !== f)
                            : prev.parallelFields.length >= PARALLEL_FIELD_MAX ? prev.parallelFields : [...prev.parallelFields, f],
                        }))}
                        className={cn(
                          'px-2.5 py-1 rounded-full border text-[11px] transition-colors',
                          active ? 'border-primary/60 bg-primary/5 text-foreground' :
                          atMax ? 'opacity-40 cursor-not-allowed border-border text-muted-foreground' :
                          'border-border text-muted-foreground hover:border-primary/40'
                        )}
                      >
                        {FIELD_LABELS[f]}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {config.parallelFields.length}/{PARALLEL_FIELD_MAX} selecionados — uma linha por grupo de "Agrupar por", cruzando todos os eixos.
                </p>
              </div>
            )}

            {isChart && config.chartType === 'slope' && (
              <div className="space-y-1.5">
                <Label className="text-xs">Pontos do slope</Label>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ['slopeFieldA', 'Ponto A'],
                    ['slopeFieldB', 'Ponto B'],
                  ] as const).map(([key, label]) => (
                    <div key={key} className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">{label}</Label>
                      <ShadcnSelect
                        value={config[key] ?? undefined}
                        onValueChange={v => setConfig(prev => ({ ...prev, [key]: v as IndicatorField }))}
                      >
                        <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Campo" /></SelectTrigger>
                        <SelectContent>
                          {(Object.keys(FIELD_LABELS) as IndicatorField[]).map(f => (
                            <SelectItem key={f} value={f}>{FIELD_LABELS[f]}</SelectItem>
                          ))}
                        </SelectContent>
                      </ShadcnSelect>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Uma linha por grupo de "Agrupar por" (ou uma só, com "Nenhum"), ligando Ponto A a Ponto B — verde se subiu, vermelho se caiu.
                </p>
              </div>
            )}

            {needsGroupValue && (
              <div className="space-y-1.5">
                <Label className="text-xs">Selecionar valor</Label>
                <ShadcnSelect value={config.groupValue ?? undefined} onValueChange={v => setConfig(prev => ({ ...prev, groupValue: v }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Escolha um valor" /></SelectTrigger>
                  <SelectContent>
                    {previewSeries.map(p => (
                      <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </ShadcnSelect>
                {previewSeries.length === 0 && (
                  <p className="text-[10px] text-muted-foreground">Nenhum valor disponível ainda pra essa dimensão.</p>
                )}
              </div>
            )}
          </div>

          {/* Agregação + campo — Box plot não usa Agregação (mostra a distribuição inteira,
              não resume pra 1 número), só o Campo. */}
          <div className={cn('grid gap-3', needsAggregation ? 'grid-cols-2' : 'grid-cols-1')}>
            {needsAggregation && (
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
            )}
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
                {!fieldRequired && (
                  <p className="text-[10px] text-muted-foreground">Não afeta a contagem — só informativo.</p>
                )}
              </div>
            )}
          </div>

          {/* Filtros (opcionais) — próprios desse indicador, combinados (E lógico) com os
              filtros globais da tela "Meus Indicadores". */}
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
              <AtivoFilterSelect
                value={config.filters.ativo}
                onChange={ativo => setConfig(prev => ({ ...prev, filters: { ...prev.filters, ativo } }))}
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
