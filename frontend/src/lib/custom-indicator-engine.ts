import { PipelineCard, PipelineColumn } from '@/types/pipeline';
import {
  CustomIndicatorConfig, IndicatorFilters, IndicatorField, GroupByDimension, AtivoFilter,
  BLOCK_LABELS, TEMPERATURE_LABELS, PRIORITY_LABELS, IndicatorTemperature, EMPTY_FILTERS,
  FIELD_LABELS,
} from '@/types/customIndicator';
import { makeCardBlockKeyResolver, makeCardColumnNameResolver } from './pipeline-blocks';
import { estimateRecorrenteComMargem, enrichEstimateRow } from './estimate-metrics';

export interface EngineInput {
  cards: PipelineCard[];
  columns: PipelineColumn[];
  estimates: any[];
}

export interface SeriesPoint {
  key: string;
  label: string;
  value: number;
}

function cardMatchesFilters(
  card: PipelineCard,
  filters: IndicatorFilters,
  blockKeyOf: (card: PipelineCard) => string | undefined
): boolean {
  if (filters.blocks.length && !filters.blocks.includes(blockKeyOf(card) as any)) return false;
  if (filters.temperature.length && !filters.temperature.includes(card.temperature as any)) return false;
  if (filters.segments.length && (!card.segmento || !filters.segments.includes(card.segmento))) return false;
  if (filters.dateFrom || filters.dateTo) {
    if (!card.probableSaleDate) return false;
    const sale = new Date(card.probableSaleDate.slice(0, 10) + 'T00:00:00');
    if (filters.dateFrom && sale < new Date(filters.dateFrom)) return false;
    if (filters.dateTo && sale > new Date(filters.dateTo)) return false;
  }
  return true;
}

// Filtro "Ativo/Inativo" — só se aplica a linhas de `estimates` (campo `ativo` da tabela),
// não a cards do Pipeline. "todas" não restringe; senão, tem que bater com o estado pedido.
function rowMatchesAtivo(row: any, filter: AtivoFilter): boolean {
  if (filter === 'todas') return true;
  const isAtiva = row.ativo !== false;
  return filter === 'ativas' ? isAtiva : !isAtiva;
}

// Horas/Hrs Sustentação podem vir como texto da calculadora (ex.: "Baixa viabilidade") quando
// o processo não é viável de automatizar — nesse caso não dá pra somar/tirar média, conta como 0.
function numericOrZero(value: number | string): number {
  return typeof value === 'string' ? 0 : value;
}

function fieldValue(row: any, field: IndicatorField | null): number {
  switch (field) {
    case 'horas':
      return numericOrZero(enrichEstimateRow(row).propostaHoras);
    case 'horasSustentacao':
      return numericOrZero(enrichEstimateRow(row).horasSustentacao);
    case 'investimentoAnual':
      return enrichEstimateRow(row).investimentoAnual;
    case 'retornoAnual':
      return enrichEstimateRow(row).retornoAnual;
    case 'roi':
      return enrichEstimateRow(row).roi;
    case 'payback':
      return enrichEstimateRow(row).payback;
    case 'breakEven':
      // Mesma fórmula do ClientAnalysis.tsx (breakEvenDefault): benefício anual ÷ 12.
      return enrichEstimateRow(row).retornoAnual / 12;
    case 'fteAsIs':
      return enrichEstimateRow(row).fteAsIs;
    case 'fteToBe':
      return enrichEstimateRow(row).fteToBe;
    case 'fteLiberado': {
      const e = enrichEstimateRow(row);
      return e.fteAsIs - e.fteToBe;
    }
    case 'custoRetrabalho':
      return enrichEstimateRow(row).custoRetrabalho;
    case 'custoImplantacao':
      return Number(row.custo_implantacao ?? 0);
    case 'custoTotalMensal':
      return Number(row.custo_total_mensal ?? 0);
    case 'volumeTransacoes':
      return Number(row.volume_transacoes ?? 0);
    case 'qtdColaboradores':
      return Number(row.qtd_colaboradores ?? 0);
    case 'recorrenteComMargem':
    default:
      return estimateRecorrenteComMargem(row);
  }
}

type Matches =
  | { kind: 'cards'; matched: PipelineCard[]; universe: number; universeRows: any[] }
  | { kind: 'estimates'; matched: { row: any; card: PipelineCard }[]; universe: number; universeRows: any[] };

// Resolve os cards (ou pares linha+card, pra estimativas) que passam nos filtros — base
// compartilhada tanto pro valor único quanto pra série agrupada do gráfico. Um card só entra
// se passar nos filtros globais da tela E nos filtros próprios do indicador (config.filters)
// — os dois são aplicados juntos, não um no lugar do outro.
function resolveMatches(
  config: CustomIndicatorConfig,
  pageFilters: IndicatorFilters,
  input: EngineInput,
  blockKeyOf: (card: PipelineCard) => string | undefined
): Matches {
  // Indicadores salvos antes do filtro por indicador existir têm `config.filters` ausente —
  // cai pra "sem filtro próprio" em vez de quebrar.
  const indicatorFilters = config.filters ?? EMPTY_FILTERS;
  const passesFilters = (card: PipelineCard) =>
    cardMatchesFilters(card, pageFilters, blockKeyOf) && cardMatchesFilters(card, indicatorFilters, blockKeyOf);

  if (config.source === 'cards') {
    const matched = input.cards.filter(passesFilters);
    return { kind: 'cards', matched, universe: input.cards.length, universeRows: [] };
  }

  // source === 'estimates': cada linha ativa é associada ao card mais recente do cliente,
  // que é quem carrega bloco/temperatura/segmento/data pros filtros e pro agrupamento.
  const latestCardByClientId = new Map<string, PipelineCard>();
  input.cards.forEach(c => {
    if (!c.clientId) return;
    const current = latestCardByClientId.get(c.clientId);
    if (!current || new Date(c.updatedAt).getTime() > new Date(current.updatedAt).getTime()) {
      latestCardByClientId.set(c.clientId, c);
    }
  });

  // "Ativo/Inativo" também é E lógico entre página e indicador — mesmo padrão dos outros
  // filtros. Sem nenhum dos dois setado, cai pro padrão histórico: só estimativas ativas.
  const pageAtivo = pageFilters.ativo ?? 'ativas';
  const indicatorAtivo = indicatorFilters.ativo ?? 'ativas';
  const estimateRowsInScope = input.estimates.filter(r => rowMatchesAtivo(r, pageAtivo) && rowMatchesAtivo(r, indicatorAtivo));
  const matched: { row: any; card: PipelineCard }[] = [];
  estimateRowsInScope.forEach(row => {
    const clientId = row.client_id != null ? String(row.client_id) : null;
    if (!clientId) return;
    const card = latestCardByClientId.get(clientId);
    if (!card) return;
    if (!passesFilters(card)) return;
    matched.push({ row, card });
  });
  return { kind: 'estimates', matched, universe: estimateRowsInScope.length, universeRows: estimateRowsInScope };
}

// Aplica a agregação escolhida (contagem/soma/média/percentual) sobre um conjunto já
// filtrado — usado tanto pro total quanto por grupo, no gráfico. Com Campo escolhido,
// "Percentual" vira soma do filtro ÷ soma do universo (não mais contagem ÷ contagem).
// `field` é explícito (não lido de config.field) pra poder reaproveitar a mesma função nos
// gráficos de bolha/coordenadas paralelas, que agregam VÁRIOS campos por grupo em vez de um só.
function aggregate(config: CustomIndicatorConfig, field: IndicatorField | null, matchedCount: number, rows: any[], universe: number, universeRows: any[]): number {
  if (config.aggregation === 'count') return matchedCount;
  if (config.aggregation === 'percent') {
    if (field) {
      const matchedSum = rows.reduce((s, row) => s + fieldValue(row, field), 0);
      const universeSum = universeRows.reduce((s, row) => s + fieldValue(row, field), 0);
      return universeSum > 0 ? (matchedSum / universeSum) * 100 : 0;
    }
    return universe > 0 ? (matchedCount / universe) * 100 : 0;
  }
  const values = rows.map(row => fieldValue(row, field));
  if (config.aggregation === 'sum') return values.reduce((s, v) => s + v, 0);
  if (config.aggregation === 'avg') return values.length > 0 ? values.reduce((s, v) => s + v, 0) / values.length : 0;
  return 0;
}

// Calcula o valor único de um indicador (visualização "Número"). `pageFilters` são os
// filtros globais da tela (iguais pra todos os indicadores); `config.filters` é o filtro
// próprio desse indicador — os dois se combinam (E lógico), não um substitui o outro.
export function calculateCustomIndicator(config: CustomIndicatorConfig, pageFilters: IndicatorFilters, input: EngineInput): number {
  const blockKeyOf = makeCardBlockKeyResolver(input.columns);
  const res = resolveMatches(config, pageFilters, input, blockKeyOf);
  const rows = res.kind === 'estimates' ? res.matched.map(m => m.row) : [];
  return aggregate(config, config.field, res.matched.length, rows, res.universe, res.universeRows);
}

const NONE_KEY = '__none__';

function monthGroupKey(dateStr: string | null): { key: string; label: string } {
  if (!dateStr) return { key: NONE_KEY, label: 'Sem data' };
  const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const label = d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
  return { key, label };
}

// Exportada pra ser reaproveitada tanto na série de uma dimensão (abaixo) quanto na matriz de
// duas dimensões (calculateCustomIndicatorMatrix) — mesma lógica de rótulo, sem duplicar.
export function groupKeyOf(
  card: PipelineCard,
  groupBy: GroupByDimension,
  blockKeyOf: (card: PipelineCard) => string | undefined,
  columnNameOf: (card: PipelineCard) => string | undefined
): { key: string; label: string } {
  switch (groupBy) {
    case 'block': {
      const bk = blockKeyOf(card);
      return { key: bk ?? NONE_KEY, label: bk ? BLOCK_LABELS[bk as keyof typeof BLOCK_LABELS] : 'Sem bloco' };
    }
    case 'stage': {
      const name = columnNameOf(card);
      return { key: name ?? NONE_KEY, label: name ?? 'Sem etapa' };
    }
    case 'temperature':
      return {
        key: card.temperature ?? NONE_KEY,
        label: card.temperature ? TEMPERATURE_LABELS[card.temperature as IndicatorTemperature] : 'Sem temperatura',
      };
    case 'priority':
      return {
        key: card.priority ?? NONE_KEY,
        label: card.priority ? PRIORITY_LABELS[card.priority] : 'Sem prioridade',
      };
    case 'technology':
      return { key: card.technology ?? NONE_KEY, label: card.technology ?? 'Sem tecnologia' };
    case 'segment':
      return { key: card.segmento ?? NONE_KEY, label: card.segmento ?? 'Sem segmento' };
    case 'responsible':
      return { key: card.responsible || NONE_KEY, label: card.responsible || 'Sem responsável' };
    case 'month':
      return monthGroupKey(card.probableSaleDate);
  }
}

// Agrupa os itens já filtrados numa única dimensão (ou num grupo "Total" só, sem groupBy) —
// base compartilhada da série de uma dimensão, do gráfico de bolha e do de coordenadas
// paralelas. A matriz (duas dimensões) tem sua própria versão cruzada, ver
// calculateCustomIndicatorMatrix.
function buildSingleDimensionGroups(
  res: Matches,
  groupBy: GroupByDimension | null,
  blockKeyOf: (card: PipelineCard) => string | undefined,
  columnNameOf: (card: PipelineCard) => string | undefined
): Map<string, { label: string; count: number; rows: any[] }> {
  const groups = new Map<string, { label: string; count: number; rows: any[] }>();
  const addToGroup = (card: PipelineCard, row?: any) => {
    const { key, label } = groupBy ? groupKeyOf(card, groupBy, blockKeyOf, columnNameOf) : { key: 'total', label: 'Total' };
    if (!groups.has(key)) groups.set(key, { label, count: 0, rows: [] });
    const g = groups.get(key)!;
    g.count += 1;
    if (row) g.rows.push(row);
  };

  if (res.kind === 'cards') {
    res.matched.forEach(card => addToGroup(card));
  } else {
    res.matched.forEach(({ card, row }) => addToGroup(card, row));
  }
  return groups;
}

// Calcula a série agrupada de um indicador (visualização "Gráfico") — mesma agregação da
// config, uma vez por grupo da dimensão escolhida em `groupBy`. `pageFilters` (globais da
// tela) e `config.filters` (do indicador) se combinam. Sem `groupBy` (agrupamento "Nenhum"),
// devolve um único ponto com o total — útil pra ver o indicador inteiro como gráfico.
export function calculateCustomIndicatorSeries(config: CustomIndicatorConfig, pageFilters: IndicatorFilters, input: EngineInput): SeriesPoint[] {
  const blockKeyOf = makeCardBlockKeyResolver(input.columns);
  const columnNameOf = makeCardColumnNameResolver(input.columns);
  const res = resolveMatches(config, pageFilters, input, blockKeyOf);

  if (!config.groupBy) {
    const rows = res.kind === 'estimates' ? res.matched.map(m => m.row) : [];
    const value = aggregate(config, config.field, res.matched.length, rows, res.universe, res.universeRows);
    return [{ key: 'total', label: 'Total', value }];
  }

  const groups = buildSingleDimensionGroups(res, config.groupBy, blockKeyOf, columnNameOf);
  const entries = Array.from(groups.entries()).map(([key, g]) => ({
    key,
    label: g.label,
    value: aggregate(config, config.field, g.count, g.rows, res.universe, res.universeRows),
  }));

  // "Mês" precisa ficar em ordem cronológica (essencial pro gráfico de linha) — as outras
  // dimensões ficam ordenadas por valor, do maior pro menor (melhor leitura em barra/pizza/treemap).
  if (config.groupBy === 'month') {
    // Comparação direta de string (não localeCompare): "YYYY-MM" ordena certo por código de
    // caractere, e "__none__" precisa ficar depois de qualquer mês real — localeCompare com
    // colação de locale não garante isso (ex.: pode tratar "_" como menor que dígitos).
    entries.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  } else {
    entries.sort((a, b) => b.value - a.value);
  }
  return entries;
}

// Resolve o valor de um indicador "Número" — se tiver `groupBy` (e `groupValue`), pega o
// ponto correspondente da série agrupada; senão, calcula o total normal. `seriesOverride`
// evita recalcular a série quando quem chama já tem ela pronta (ex.: a listagem da página).
export function resolveIndicatorValue(
  config: CustomIndicatorConfig,
  pageFilters: IndicatorFilters,
  input: EngineInput,
  seriesOverride?: SeriesPoint[]
): number {
  if (!config.groupBy) return calculateCustomIndicator(config, pageFilters, input);
  const series = seriesOverride ?? calculateCustomIndicatorSeries(config, pageFilters, input);
  return series.find(p => p.key === config.groupValue)?.value ?? 0;
}

// Limites de visualização da matriz (multi-set/empilhado) — só a APRESENTAÇÃO trunca; a
// agregação sempre roda sobre o dado completo antes de cortar. MAX_MATRIX_SERIES = 5 porque
// CHART_PALETTE só tem 5 cores fixas — acima disso a cor começaria a se repetir entre séries.
const MAX_MATRIX_GROUPS = 8;
const MAX_MATRIX_SERIES = 5;

export interface MatrixData {
  // Uma linha por grupo mostrado: { category: <rótulo do grupo>, [rótulo da série]: valor }.
  // Formato "largo", já pronto pro <BarChart> do Recharts (um <Bar dataKey> por série).
  rows: Record<string, string | number>[];
  categoryKey: string;
  // Rótulos das séries mostradas, na MESMA ordem em toda barra (fixa por indicador, ordenada
  // pelo total da série) — garante que a legenda e as cores batem em todas as categorias.
  seriesKeys: string[];
  truncatedGroups: { shown: number; total: number };
  truncatedSeries: { shown: number; total: number };
}

const EMPTY_MATRIX: MatrixData = {
  rows: [], categoryKey: 'category', seriesKeys: [],
  truncatedGroups: { shown: 0, total: 0 }, truncatedSeries: { shown: 0, total: 0 },
};

// Calcula a matriz de duas dimensões (Agrupar por × Quebrar por) de um indicador — base do
// gráfico de barra multi-set/empilhado. Reaproveita resolveMatches/aggregate/groupKeyOf, os
// mesmos usados pro valor único e pela série de uma dimensão — não é um motor novo, é a mesma
// base de cálculo cruzada em duas camadas em vez de uma.
export function calculateCustomIndicatorMatrix(
  config: CustomIndicatorConfig,
  pageFilters: IndicatorFilters,
  input: EngineInput
): MatrixData {
  if (!config.breakdownBy) return EMPTY_MATRIX;

  const blockKeyOf = makeCardBlockKeyResolver(input.columns);
  const columnNameOf = makeCardColumnNameResolver(input.columns);
  const res = resolveMatches(config, pageFilters, input, blockKeyOf);
  const breakdownBy = config.breakdownBy;

  // célula = grupo (linha) × quebra (série) — mesma estrutura {count, rows} que aggregate()
  // já sabe consumir, só que agora uma por combinação em vez de uma por grupo.
  const cells = new Map<string, Map<string, { count: number; rows: any[] }>>();
  const groupLabels = new Map<string, string>();
  const breakdownLabels = new Map<string, string>();

  const addToCell = (card: PipelineCard, row?: any) => {
    const g = config.groupBy ? groupKeyOf(card, config.groupBy, blockKeyOf, columnNameOf) : { key: 'total', label: 'Total' };
    const b = groupKeyOf(card, breakdownBy, blockKeyOf, columnNameOf);
    groupLabels.set(g.key, g.label);
    breakdownLabels.set(b.key, b.label);
    if (!cells.has(g.key)) cells.set(g.key, new Map());
    const groupMap = cells.get(g.key)!;
    if (!groupMap.has(b.key)) groupMap.set(b.key, { count: 0, rows: [] });
    const cell = groupMap.get(b.key)!;
    cell.count += 1;
    if (row) cell.rows.push(row);
  };

  if (res.kind === 'cards') {
    res.matched.forEach(card => addToCell(card));
  } else {
    res.matched.forEach(({ card, row }) => addToCell(card, row));
  }

  if (groupLabels.size === 0 || breakdownLabels.size === 0) return EMPTY_MATRIX;

  const cellValue = (groupKey: string, breakdownKey: string): number => {
    const cell = cells.get(groupKey)?.get(breakdownKey);
    if (!cell) return 0; // combinação sem registro — mostra 0, nunca omite (ver decisão registrada no chat)
    return aggregate(config, config.field, cell.count, cell.rows, res.universe, res.universeRows);
  };

  const allGroupKeys = Array.from(groupLabels.keys());
  const allBreakdownKeys = Array.from(breakdownLabels.keys());
  const groupTotal = (gKey: string) => allBreakdownKeys.reduce((s, bKey) => s + cellValue(gKey, bKey), 0);
  const breakdownTotal = (bKey: string) => allGroupKeys.reduce((s, gKey) => s + cellValue(gKey, bKey), 0);

  // Eixo principal: "Mês" cronológico (igual à série de uma dimensão), resto por valor total
  // decrescente. Séries: sempre por total decrescente, e essa ordem fica fixa em toda barra.
  const sortedGroupKeys = config.groupBy === 'month'
    ? allGroupKeys.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    : allGroupKeys.slice().sort((a, b) => groupTotal(b) - groupTotal(a));
  const sortedBreakdownKeys = allBreakdownKeys.slice().sort((a, b) => breakdownTotal(b) - breakdownTotal(a));

  const shownGroupKeys = sortedGroupKeys.slice(0, MAX_MATRIX_GROUPS);
  const shownBreakdownKeys = sortedBreakdownKeys.slice(0, MAX_MATRIX_SERIES);
  const seriesKeys = shownBreakdownKeys.map(k => breakdownLabels.get(k)!);

  const rows = shownGroupKeys.map(gKey => {
    const row: Record<string, string | number> = { category: groupLabels.get(gKey)! };
    shownBreakdownKeys.forEach(bKey => { row[breakdownLabels.get(bKey)!] = cellValue(gKey, bKey); });
    return row;
  });

  return {
    rows,
    categoryKey: 'category',
    seriesKeys,
    truncatedGroups: { shown: shownGroupKeys.length, total: sortedGroupKeys.length },
    truncatedSeries: { shown: shownBreakdownKeys.length, total: sortedBreakdownKeys.length },
  };
}

// Limite de bolhas/linhas mostradas — mesma ideia do MAX_MATRIX_GROUPS: a agregação roda sobre
// o dado completo, só a apresentação corta (mantendo as maiores, pra não virar uma nuvem ilegível).
const MAX_BUBBLE_POINTS = 10;
const MAX_PARALLEL_LINES = 10;

export interface BubblePoint {
  key: string;
  label: string;
  x: number;
  y: number;
  size: number;
}

export interface BubbleData {
  points: BubblePoint[];
  truncated: { shown: number; total: number };
}

const EMPTY_BUBBLE: BubbleData = { points: [], truncated: { shown: 0, total: 0 } };

// Calcula o gráfico de bolha — cada bolha é um grupo de `groupBy` (ou um total só, sem
// groupBy), com Eixo X/Eixo Y/Tamanho vindos de 3 campos próprios (bubbleXField/Y/Size),
// cada um agregado pela mesma `aggregation` da config. Reaproveita resolveMatches/aggregate/
// groupKeyOf/buildSingleDimensionGroups — não é um motor novo, é a mesma base calculando 3
// campos por grupo em vez de 1.
export function calculateCustomIndicatorBubble(config: CustomIndicatorConfig, pageFilters: IndicatorFilters, input: EngineInput): BubbleData {
  if (!config.bubbleXField || !config.bubbleYField || !config.bubbleSizeField) return EMPTY_BUBBLE;

  const blockKeyOf = makeCardBlockKeyResolver(input.columns);
  const columnNameOf = makeCardColumnNameResolver(input.columns);
  const res = resolveMatches(config, pageFilters, input, blockKeyOf);
  const groups = buildSingleDimensionGroups(res, config.groupBy, blockKeyOf, columnNameOf);
  if (groups.size === 0) return EMPTY_BUBBLE;

  const entries: BubblePoint[] = Array.from(groups.entries()).map(([key, g]) => ({
    key,
    label: g.label,
    x: aggregate(config, config.bubbleXField, g.count, g.rows, res.universe, res.universeRows),
    y: aggregate(config, config.bubbleYField, g.count, g.rows, res.universe, res.universeRows),
    size: aggregate(config, config.bubbleSizeField, g.count, g.rows, res.universe, res.universeRows),
  }));

  // Corta mantendo as maiores bolhas — mais informativo que uma ordem arbitrária ao truncar.
  entries.sort((a, b) => b.size - a.size);
  const shown = entries.slice(0, MAX_BUBBLE_POINTS);
  return { points: shown, truncated: { shown: shown.length, total: entries.length } };
}

export interface ParallelAxis {
  field: IndicatorField;
  label: string;
}

export interface ParallelLine {
  key: string;
  label: string;
  values: Partial<Record<IndicatorField, number>>;
}

export interface ParallelData {
  axes: ParallelAxis[];
  lines: ParallelLine[];
  truncated: { shown: number; total: number };
}

const EMPTY_PARALLEL: ParallelData = { axes: [], lines: [], truncated: { shown: 0, total: 0 } };

// Calcula as coordenadas paralelas — cada eixo é um campo de `parallelFields` (3 a 6), cada
// linha é um grupo de `groupBy` (ou um total só, sem groupBy) cruzando todos os eixos, cada
// valor agregado pela mesma `aggregation` da config. Mesma base compartilhada do gráfico de
// bolha (buildSingleDimensionGroups), só que com N campos por grupo em vez de 3.
export function calculateCustomIndicatorParallel(config: CustomIndicatorConfig, pageFilters: IndicatorFilters, input: EngineInput): ParallelData {
  const fields = config.parallelFields ?? [];
  if (fields.length < 2) return EMPTY_PARALLEL;

  const blockKeyOf = makeCardBlockKeyResolver(input.columns);
  const columnNameOf = makeCardColumnNameResolver(input.columns);
  const res = resolveMatches(config, pageFilters, input, blockKeyOf);
  const groups = buildSingleDimensionGroups(res, config.groupBy, blockKeyOf, columnNameOf);
  if (groups.size === 0) return EMPTY_PARALLEL;

  const entries: ParallelLine[] = Array.from(groups.entries()).map(([key, g]) => {
    const values: Partial<Record<IndicatorField, number>> = {};
    fields.forEach(f => { values[f] = aggregate(config, f, g.count, g.rows, res.universe, res.universeRows); });
    return { key, label: g.label, values };
  });

  // Corta mantendo as linhas com maior valor no primeiro eixo — ordem determinística e útil.
  entries.sort((a, b) => (b.values[fields[0]] ?? 0) - (a.values[fields[0]] ?? 0));
  const shown = entries.slice(0, MAX_PARALLEL_LINES);
  return {
    axes: fields.map(f => ({ field: f, label: FIELD_LABELS[f] })),
    lines: shown,
    truncated: { shown: shown.length, total: entries.length },
  };
}

const MAX_SLOPE_LINES = 10;

export interface SlopePoint {
  key: string;
  label: string;
  a: number;
  b: number;
}

export interface SlopeData {
  points: SlopePoint[];
  truncated: { shown: number; total: number };
}

const EMPTY_SLOPE: SlopeData = { points: [], truncated: { shown: 0, total: 0 } };

// Calcula o slope chart — cada linha é um grupo de `groupBy` (ou um total só, sem groupBy),
// ligando o valor de `slopeFieldA` a `slopeFieldB` (ambos agregados pela mesma `aggregation`).
// É essencialmente coordenadas paralelas com 2 eixos fixos, só que com um tipo de retorno
// próprio (a/b nomeados) pro desenho de slope (ponto-a-ponto colorido por subiu/caiu).
export function calculateCustomIndicatorSlope(config: CustomIndicatorConfig, pageFilters: IndicatorFilters, input: EngineInput): SlopeData {
  if (!config.slopeFieldA || !config.slopeFieldB) return EMPTY_SLOPE;

  const blockKeyOf = makeCardBlockKeyResolver(input.columns);
  const columnNameOf = makeCardColumnNameResolver(input.columns);
  const res = resolveMatches(config, pageFilters, input, blockKeyOf);
  const groups = buildSingleDimensionGroups(res, config.groupBy, blockKeyOf, columnNameOf);
  if (groups.size === 0) return EMPTY_SLOPE;

  const entries: SlopePoint[] = Array.from(groups.entries()).map(([key, g]) => ({
    key,
    label: g.label,
    a: aggregate(config, config.slopeFieldA, g.count, g.rows, res.universe, res.universeRows),
    b: aggregate(config, config.slopeFieldB, g.count, g.rows, res.universe, res.universeRows),
  }));

  // Corta mantendo as maiores variações (|b-a|) — os "movers" mais expressivos, mais
  // informativo que uma ordem arbitrária ao truncar.
  entries.sort((x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a));
  const shown = entries.slice(0, MAX_SLOPE_LINES);
  return { points: shown, truncated: { shown: shown.length, total: entries.length } };
}

const MAX_BOXPLOT_GROUPS = 10;

export interface BoxPlotStats {
  key: string;
  label: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  count: number;
}

export interface BoxPlotData {
  boxes: BoxPlotStats[];
  truncated: { shown: number; total: number };
}

const EMPTY_BOXPLOT: BoxPlotData = { boxes: [], truncated: { shown: 0, total: 0 } };

// Percentil por interpolação linear (mesmo método do numpy/Excel "inclusive") — `sorted` já
// precisa estar ordenado crescente.
function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return base + 1 < sorted.length ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
}

// Calcula o box plot — cada caixa é um grupo de `groupBy` (ou um total só, sem groupBy), com a
// distribuição (mín/Q1/mediana/Q3/máx) dos valores de `field` nas linhas daquele grupo. Não usa
// `aggregate()` (que resume pra 1 número) — usa direto os `rows` que buildSingleDimensionGroups
// já separa por grupo, e aplica fieldValue() em cada linha pra ter a distribuição completa.
export function calculateCustomIndicatorBoxPlot(config: CustomIndicatorConfig, pageFilters: IndicatorFilters, input: EngineInput): BoxPlotData {
  if (!config.field) return EMPTY_BOXPLOT;

  const blockKeyOf = makeCardBlockKeyResolver(input.columns);
  const columnNameOf = makeCardColumnNameResolver(input.columns);
  const res = resolveMatches(config, pageFilters, input, blockKeyOf);
  const groups = buildSingleDimensionGroups(res, config.groupBy, blockKeyOf, columnNameOf);
  if (groups.size === 0) return EMPTY_BOXPLOT;

  const entries: BoxPlotStats[] = Array.from(groups.entries())
    .map(([key, g]) => {
      const values = g.rows.map(row => fieldValue(row, config.field)).sort((a, b) => a - b);
      return {
        key,
        label: g.label,
        count: values.length,
        min: values[0] ?? 0,
        q1: quantile(values, 0.25),
        median: quantile(values, 0.5),
        q3: quantile(values, 0.75),
        max: values[values.length - 1] ?? 0,
      };
    })
    // Grupo sem nenhuma linha de estimativa (só cards sem fonte financeira casada) não tem
    // distribuição pra mostrar — cai fora em vez de virar uma caixa vazia.
    .filter(b => b.count > 0);
  if (entries.length === 0) return EMPTY_BOXPLOT;

  entries.sort((a, b) => b.median - a.median);
  const shown = entries.slice(0, MAX_BOXPLOT_GROUPS);
  return { boxes: shown, truncated: { shown: shown.length, total: entries.length } };
}
