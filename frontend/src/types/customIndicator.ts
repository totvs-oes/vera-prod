import { BlockKey, Priority, Technology } from './pipeline';

export type IndicatorSource = 'cards' | 'estimates';
export type IndicatorAggregation = 'count' | 'sum' | 'avg' | 'percent';
export type IndicatorField =
  | 'horas' | 'horasSustentacao'
  | 'recorrenteComMargem' | 'investimentoAnual' | 'retornoAnual' | 'roi' | 'payback' | 'breakEven'
  | 'fteAsIs' | 'fteToBe' | 'fteLiberado' | 'custoRetrabalho'
  | 'custoImplantacao' | 'custoTotalMensal' | 'volumeTransacoes' | 'qtdColaboradores';
export type IndicatorTemperature = 'quente' | 'morno' | 'frio';
export type IndicatorVisualization = 'number' | 'chart';
export type GroupByDimension =
  | 'block' | 'stage' | 'temperature' | 'priority' | 'technology'
  | 'segment' | 'responsible' | 'month';
export type ChartType = 'bar' | 'pie' | 'line' | 'treemap' | 'bubble' | 'parallel' | 'slope' | 'boxplot';
// Só vale pra fonte "Estimativas financeiras" (campo `ativo` da tabela estimates) — cards do
// Pipeline não têm esse conceito. Padrão "ativas" preserva o comportamento de sempre.
export type AtivoFilter = 'ativas' | 'inativas' | 'todas';

export interface IndicatorFilters {
  blocks: BlockKey[];
  temperature: IndicatorTemperature[];
  segments: string[];
  dateFrom: string | null;
  dateTo: string | null;
  ativo: AtivoFilter;
}

export const ATIVO_FILTER_OPTIONS: AtivoFilter[] = ['ativas', 'inativas', 'todas'];
export const ATIVO_FILTER_LABELS: Record<AtivoFilter, string> = {
  ativas: 'Só estimativas ativas',
  inativas: 'Só estimativas inativas',
  todas: 'Todas (ativas e inativas)',
};

export interface CustomIndicatorConfig {
  source: IndicatorSource;
  aggregation: IndicatorAggregation;
  field: IndicatorField | null;
  // Filtro próprio do indicador — combinado (E lógico) com os filtros globais da tela "Meus
  // Indicadores": um card só entra se passar nos dois ao mesmo tempo.
  filters: IndicatorFilters;
  visualization: IndicatorVisualization;
  groupBy: GroupByDimension | null;
  // Só usado quando visualization === 'number' e groupBy está setado: qual valor do
  // agrupamento (a `key` do SeriesPoint) o número deve mostrar — ex.: groupBy "block" +
  // groupValue "proposta" mostra só a contagem/soma do bloco Proposta como um número único.
  groupValue: string | null;
  chartType: ChartType | null;
  // Só vale quando chartType === 'bar': segunda dimensão de quebra (multi-set/empilhado).
  // Não pode ser igual a `groupBy` — cada card só tem um valor por dimensão, então cruzar a
  // mesma dimensão consigo mesma resultaria numa matriz praticamente vazia (só a diagonal).
  breakdownBy: GroupByDimension | null;
  // Só vale com `breakdownBy` setado: barras empilhadas em vez de lado a lado.
  stacked: boolean;
  // Só vale quando chartType === 'bubble': cada bolha é um grupo de `groupBy` (ou um total só,
  // sem groupBy), com X/Y/Tamanho vindos de 3 campos agregados pela mesma `aggregation` da config.
  bubbleXField: IndicatorField | null;
  bubbleYField: IndicatorField | null;
  bubbleSizeField: IndicatorField | null;
  // Só vale quando chartType === 'parallel': 3 a 6 campos, cada um vira um eixo; cada grupo de
  // `groupBy` vira uma linha cruzando os eixos, com o valor agregado (mesma `aggregation`).
  parallelFields: IndicatorField[];
  // Só vale quando chartType === 'slope': 2 campos (Ponto A/Ponto B); cada grupo de `groupBy`
  // vira uma linha ligando os dois valores, colorida por subiu/caiu.
  slopeFieldA: IndicatorField | null;
  slopeFieldB: IndicatorField | null;
}

export const GROUP_BY_LABELS: Record<GroupByDimension, string> = {
  block: 'Bloco do pipeline',
  stage: 'Etapa (coluna)',
  temperature: 'Temperatura',
  priority: 'Prioridade',
  technology: 'Tecnologia',
  segment: 'Segmento do cliente',
  responsible: 'Responsável',
  month: 'Mês (data provável de venda)',
};

export const CHART_TYPE_LABELS: Record<ChartType, string> = {
  bar: 'Barra',
  pie: 'Pizza',
  line: 'Linha',
  treemap: 'Treemap',
  bubble: 'Bolha',
  parallel: 'Coordenadas paralelas',
  slope: 'Slope (inclinação)',
  boxplot: 'Box plot',
};

export const CHART_TYPE_HINTS: Record<ChartType, string> = {
  bar: 'Comparar valores entre categorias',
  pie: 'Proporção de cada categoria no total',
  line: 'Evolução ao longo do tempo — ideal com "Mês"',
  treemap: 'Proporção do total, em blocos de área',
  bubble: 'Compara 3 métricas ao mesmo tempo (X, Y e tamanho), uma bolha por grupo',
  parallel: 'Compara várias métricas por grupo, uma linha cruzando os eixos',
  slope: 'Compara dois valores por grupo — mostra quem subiu e quem caiu',
  boxplot: 'Mostra a distribuição do campo por grupo (mínimo, quartis, mediana, máximo)',
};

// Paleta categórica pros gráficos (pizza/treemap) — mesmas variáveis usadas nos outros
// gráficos do sistema (Business Case), consistente em claro e escuro.
export const CHART_PALETTE = [
  'hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))',
  'hsl(var(--chart-4))', 'hsl(var(--chart-5))',
];

export interface CustomIndicator {
  id: string;
  name: string;
  icon: string;
  color: string;
  config: CustomIndicatorConfig;
  position: number;
  // Privado por padrão — só quem criou vê. Marcado como compartilhado, fica visível pra
  // todo mundo que acessa a tela (mesma regra de antes, quando não existia esse filtro).
  shared: boolean;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export const EMPTY_FILTERS: IndicatorFilters = {
  blocks: [], temperature: [], segments: [], dateFrom: null, dateTo: null, ativo: 'ativas',
};

export const EMPTY_CONFIG: CustomIndicatorConfig = {
  source: 'cards',
  aggregation: 'count',
  field: null,
  filters: EMPTY_FILTERS,
  visualization: 'number',
  groupBy: null,
  groupValue: null,
  chartType: null,
  breakdownBy: null,
  stacked: false,
  bubbleXField: null,
  bubbleYField: null,
  bubbleSizeField: null,
  parallelFields: [],
  slopeFieldA: null,
  slopeFieldB: null,
};

// Mesma ordem das colunas de detalhe do Painel Executivo (ClientAnalysis.tsx,
// DETAIL_COLUMN_DEFS) — Horas, Hrs Sustentação, Val. Recorrente/Mês, Recorrência Anual,
// Retorno Anual, ROI, Payback, Break Even, FTE As Is, FTE To Be, Retrabalho — mais FTE
// Liberado (só existe aqui, não na tabela do Painel Executivo) e os campos extras de custo/
// volume no fim.
export const FIELD_LABELS: Record<IndicatorField, string> = {
  horas: 'Horas',
  horasSustentacao: 'Horas de sustentação',
  recorrenteComMargem: 'Valor recorrente com margem (MRR)',
  investimentoAnual: 'Investimento anual',
  retornoAnual: 'Retorno anual estimado',
  roi: 'ROI (%)',
  payback: 'Payback (meses)',
  breakEven: 'Break even (R$/mês)',
  fteAsIs: 'FTE atual (como é)',
  fteToBe: 'FTE após automação (como vai ficar)',
  fteLiberado: 'FTE liberado',
  custoRetrabalho: 'Custo de retrabalho',
  custoImplantacao: 'Custo de implantação',
  custoTotalMensal: 'Custo mensal atual (antes da automação)',
  volumeTransacoes: 'Volume de transações',
  qtdColaboradores: 'Colaboradores envolvidos',
};

// Unidade de cada campo — usada só pra formatar o valor calculado (moeda, %, meses, FTE, horas, contagem).
export type FieldUnit = 'currency' | 'percent' | 'months' | 'fte' | 'hours' | 'count';

export const FIELD_UNITS: Record<IndicatorField, FieldUnit> = {
  horas: 'hours',
  horasSustentacao: 'hours',
  recorrenteComMargem: 'currency',
  investimentoAnual: 'currency',
  retornoAnual: 'currency',
  roi: 'percent',
  payback: 'months',
  breakEven: 'currency',
  fteAsIs: 'fte',
  fteToBe: 'fte',
  fteLiberado: 'fte',
  custoRetrabalho: 'currency',
  custoImplantacao: 'currency',
  custoTotalMensal: 'currency',
  volumeTransacoes: 'count',
  qtdColaboradores: 'count',
};

// Formata o valor calculado de um indicador conforme a agregação e (quando aplicável) a
// unidade do campo escolhido — usado tanto no preview do construtor quanto na listagem.
export function formatIndicatorValue(aggregation: IndicatorAggregation, field: IndicatorField | null, value: number): string {
  if (aggregation === 'percent') return `${value.toFixed(1)}%`;
  if (aggregation === 'count' || !field) return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  switch (FIELD_UNITS[field]) {
    case 'currency':
      return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
    case 'percent':
      return `${value.toFixed(1)}%`;
    case 'months':
      return `${value.toFixed(1)} meses`;
    case 'fte':
      return `${value.toFixed(1)} FTEs`;
    case 'hours':
      return `${value.toFixed(1)} h`;
    case 'count':
    default:
      return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  }
}

export const BLOCK_LABELS: Record<BlockKey, string> = {
  qualificacao: 'Qualificação',
  documentacao: 'Documentação',
  proposta: 'Proposta',
  cancelado: 'Cancelado',
  finalizado: 'Finalizado',
};

export const TEMPERATURE_LABELS: Record<IndicatorTemperature, string> = {
  quente: 'Quente',
  morno: 'Morno',
  frio: 'Frio',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

// Lista fixa de ícones disponíveis no construtor (nomes de componentes lucide-react).
export const ICON_OPTIONS = [
  'Kanban', 'Flame', 'TrendingUp', 'Target', 'Clock', 'DollarSign', 'CheckCircle2',
  'Percent', 'CalendarCheck', 'Users', 'Building2', 'Briefcase', 'Gauge', 'Star', 'Zap',
] as const;

export type IconOption = typeof ICON_OPTIONS[number];

// Paleta fixa — mesmas classes já usadas pelos indicadores do sistema (evita classes
// Tailwind geradas dinamicamente, que não seriam detectadas pelo scanner do build).
export const COLOR_OPTIONS = ['primary', 'rose', 'emerald', 'blue', 'amber', 'violet', 'cyan'] as const;
export type ColorOption = typeof COLOR_OPTIONS[number];

export const COLOR_CLASSES: Record<ColorOption, { color: string; bg: string }> = {
  primary: { color: 'text-primary', bg: 'bg-primary/10' },
  rose: { color: 'text-rose-600', bg: 'bg-rose-50' },
  emerald: { color: 'text-emerald-600', bg: 'bg-emerald-50' },
  blue: { color: 'text-blue-600', bg: 'bg-blue-50' },
  amber: { color: 'text-amber-600', bg: 'bg-amber-50' },
  violet: { color: 'text-violet-600', bg: 'bg-violet-50' },
  cyan: { color: 'text-cyan-600', bg: 'bg-cyan-50' },
};
