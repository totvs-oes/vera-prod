import { PipelineCard, PipelineColumn } from '@/types/pipeline';
import {
  CustomIndicatorConfig, IndicatorFilters, IndicatorField, GroupByDimension, AtivoFilter,
  BLOCK_LABELS, TEMPERATURE_LABELS, PRIORITY_LABELS, IndicatorTemperature, EMPTY_FILTERS,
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
function aggregate(config: CustomIndicatorConfig, matchedCount: number, rows: any[], universe: number, universeRows: any[]): number {
  if (config.aggregation === 'count') return matchedCount;
  if (config.aggregation === 'percent') {
    if (config.field) {
      const matchedSum = rows.reduce((s, row) => s + fieldValue(row, config.field), 0);
      const universeSum = universeRows.reduce((s, row) => s + fieldValue(row, config.field), 0);
      return universeSum > 0 ? (matchedSum / universeSum) * 100 : 0;
    }
    return universe > 0 ? (matchedCount / universe) * 100 : 0;
  }
  const values = rows.map(row => fieldValue(row, config.field));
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
  return aggregate(config, res.matched.length, rows, res.universe, res.universeRows);
}

const NONE_KEY = '__none__';

function monthGroupKey(dateStr: string | null): { key: string; label: string } {
  if (!dateStr) return { key: NONE_KEY, label: 'Sem data' };
  const d = new Date(dateStr.slice(0, 10) + 'T00:00:00');
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const label = d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
  return { key, label };
}

function groupKeyOf(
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
    const value = aggregate(config, res.matched.length, rows, res.universe, res.universeRows);
    return [{ key: 'total', label: 'Total', value }];
  }

  const groups = new Map<string, { label: string; count: number; rows: any[] }>();
  const addToGroup = (card: PipelineCard, row?: any) => {
    const { key, label } = groupKeyOf(card, config.groupBy!, blockKeyOf, columnNameOf);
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

  const entries = Array.from(groups.entries()).map(([key, g]) => ({
    key,
    label: g.label,
    value: aggregate(config, g.count, g.rows, res.universe, res.universeRows),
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
