import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { usePipeline } from '@/context/PipelineContext';
import { useAuth } from '@/context/AuthContext';
import { PipelineCard, BlockKey } from '@/types/pipeline';
import { apiGetEstimates, apiGetPipelineMovedHistory, MovedHistoryEntry } from '@/lib/api';
import { aggregateClientEstimates } from '@/lib/estimate-metrics';

export interface DashboardFilters {
  clientIds: string[];
  segments: string[];
  statuses: string[];
  dateFrom: Date | null;
  dateTo: Date | null;
}

export const EMPTY_DASHBOARD_FILTERS: DashboardFilters = {
  clientIds: [], segments: [], statuses: [], dateFrom: null, dateTo: null,
};

export interface FilterOptions {
  clients: { id: string; name: string }[];
  segments: string[];
  statuses: string[];
}

export interface AgingStage {
  name: string;
  avgDays: number;
  color: string;
}

export interface SumAvg {
  sum: number;
  avg: number;
}

export interface DashboardIndicators {
  loading: boolean;
  canViewFinancial: boolean;
  filterOptions: FilterOptions;
  pipelineTotal: number;
  leadsQuentes: number;
  mrrPotencial: number;
  mrrRealizado: number;
  recorrenteMedio: number;
  roiMedio: number;
  retornoAnualMedio: number;
  paybackMedio: number;
  fechamentosPrevistos: number;
  aging: AgingStage[];
  fteLiberadoPotencial: SumAvg;
  fteLiberadoRealizado: SumAvg;
  taxaConversao: number;
}

// Blocos "ativos" do funil (etapa ainda em andamento, sem contar Cancelado/Finalizado).
const ACTIVE_BLOCKS: BlockKey[] = ['qualificacao', 'documentacao', 'proposta'];
// Blocos considerados na Taxa de Conversão — exclui "Qualificação", que ainda não é negócio em curso.
const FUNNEL_BLOCKS: BlockKey[] = ['documentacao', 'proposta', 'cancelado', 'finalizado'];
const DAY_MS = 24 * 60 * 60 * 1000;

function avg(items: number[]): number {
  return items.length > 0 ? items.reduce((s, v) => s + v, 0) / items.length : 0;
}

export function useDashboardIndicators(filters: DashboardFilters): DashboardIndicators {
  const { cards, columns, loading: pipelineLoading } = usePipeline();
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canViewFinancial = isAdmin || can('painel_executivo');

  const [estimates, setEstimates] = useState<any[]>([]);
  const [movedHistory, setMovedHistory] = useState<MovedHistoryEntry[]>([]);
  const [financialLoading, setFinancialLoading] = useState(canViewFinancial);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    apiGetPipelineMovedHistory()
      .then(setMovedHistory)
      .catch(() => toast.error('Erro ao carregar histórico de movimentação do pipeline'))
      .finally(() => setHistoryLoading(false));
  }, []);

  useEffect(() => {
    if (!canViewFinancial) { setFinancialLoading(false); return; }
    setFinancialLoading(true);
    apiGetEstimates()
      .then(setEstimates)
      .catch(() => toast.error('Erro ao carregar estimativas do Painel Executivo'))
      .finally(() => setFinancialLoading(false));
  }, [canViewFinancial]);

  const columnNameById = useMemo(
    () => new Map(columns.map(c => [c.id, c.name])),
    [columns]
  );
  const cardColumnName = useMemo(
    () => (card: PipelineCard) => columnNameById.get(card.columnId) ?? '',
    [columnNameById]
  );

  const columnBlockKeyById = useMemo(
    () => new Map(columns.map(c => [c.id, c.blockKey])),
    [columns]
  );
  const cardBlockKey = useMemo(
    () => (card: PipelineCard) => columnBlockKeyById.get(card.columnId),
    [columnBlockKeyById]
  );

  const activeCards = useMemo(
    () => cards.filter(c => ACTIVE_BLOCKS.includes(cardBlockKey(c) as BlockKey)),
    [cards, cardBlockKey]
  );
  const finishedCards = useMemo(
    () => cards.filter(c => cardBlockKey(c) === 'finalizado'),
    [cards, cardBlockKey]
  );

  const matchesFilters = useMemo(() => {
    return (card: PipelineCard): boolean => {
      if (filters.clientIds.length && (!card.clientId || !filters.clientIds.includes(card.clientId))) return false;
      if (filters.segments.length && (!card.segmento || !filters.segments.includes(card.segmento))) return false;
      if (filters.statuses.length && !filters.statuses.includes(cardColumnName(card))) return false;
      if (filters.dateFrom || filters.dateTo) {
        if (!card.probableSaleDate) return false;
        const sale = new Date(card.probableSaleDate.slice(0, 10) + 'T00:00:00');
        if (filters.dateFrom && sale < filters.dateFrom) return false;
        if (filters.dateTo && sale > filters.dateTo) return false;
      }
      return true;
    };
  }, [filters, cardColumnName]);

  const filteredActiveCards = useMemo(() => activeCards.filter(matchesFilters), [activeCards, matchesFilters]);
  const filteredFinishedCards = useMemo(() => finishedCards.filter(matchesFilters), [finishedCards, matchesFilters]);
  // Todos os cards (qualquer bloco, incluindo Cancelado) que passam nos filtros — usado na Taxa de Conversão.
  const filteredAllCards = useMemo(() => cards.filter(matchesFilters), [cards, matchesFilters]);
  // Só o bloco "Proposta": base dos indicadores financeiros "potenciais" e de Fechamentos Previstos.
  const propostaIds = useMemo(
    () => new Set(filteredActiveCards.filter(c => cardBlockKey(c) === 'proposta').map(c => c.id)),
    [filteredActiveCards, cardBlockKey]
  );

  const filterOptions = useMemo<FilterOptions>(() => {
    const clientMap = new Map<string, string>();
    const segmentSet = new Set<string>();
    cards.forEach(c => {
      if (c.clientId) clientMap.set(c.clientId, c.clientName);
      if (c.segmento) segmentSet.add(c.segmento);
    });
    return {
      clients: Array.from(clientMap.entries())
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      segments: Array.from(segmentSet).sort(),
      statuses: [...columns].sort((a, b) => a.position - b.position).map(c => c.name),
    };
  }, [cards, columns]);

  // ── indicadores 01, 02, 08, 11 (nível de card de pipeline) ────────────────
  const pipelineTotal = filteredActiveCards.length;
  const leadsQuentes = filteredActiveCards.filter(c => c.temperature === 'quente').length;

  const fechamentosPrevistos = useMemo(() => {
    const now = new Date();
    return filteredActiveCards.filter(c => {
      if (!propostaIds.has(c.id)) return false;
      if (!c.probableSaleDate) return false;
      const d = new Date(c.probableSaleDate.slice(0, 10) + 'T00:00:00');
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }).length;
  }, [filteredActiveCards, propostaIds]);

  // Taxa de Conversão: Finalizado ÷ (Documentação + Proposta + Cancelado + Finalizado).
  // Qualificação fica de fora — ainda não é um negócio em curso.
  const funnelCards = useMemo(
    () => filteredAllCards.filter(c => FUNNEL_BLOCKS.includes(cardBlockKey(c) as BlockKey)),
    [filteredAllCards, cardBlockKey]
  );
  const taxaConversao = funnelCards.length > 0
    ? (funnelCards.filter(c => cardBlockKey(c) === 'finalizado').length / funnelCards.length) * 100
    : 0;

  // ── indicadores 03-07, 10 (nível de cliente agregado, via `estimates`) ────
  const latestCardByClientId = useMemo(() => {
    const map = new Map<string, PipelineCard>();
    cards.forEach(c => {
      if (!c.clientId) return;
      const current = map.get(c.clientId);
      if (!current || new Date(c.updatedAt).getTime() > new Date(current.updatedAt).getTime()) {
        map.set(c.clientId, c);
      }
    });
    return map;
  }, [cards]);

  const financial = useMemo(() => {
    const finishedIds = new Set(filteredFinishedCards.map(c => c.id));

    const byClient = new Map<string, any[]>();
    estimates.forEach(row => {
      if (row.ativo === false) return; // estimativa desativada: fora dos indicadores
      const clientId = row.client_id != null ? String(row.client_id) : null;
      if (!clientId) return;
      if (!byClient.has(clientId)) byClient.set(clientId, []);
      byClient.get(clientId)!.push(row);
    });

    const potencial: ReturnType<typeof aggregateClientEstimates>[] = [];
    const realizado: ReturnType<typeof aggregateClientEstimates>[] = [];
    let estimatesComValorPotencial = 0;

    byClient.forEach((rows, clientId) => {
      const latestCard = latestCardByClientId.get(clientId);
      if (!latestCard) return; // sem card de pipeline correspondente: status desconhecido, exclui
      const isActiveMatch = propostaIds.has(latestCard.id);
      const isFinishedMatch = finishedIds.has(latestCard.id);
      if (!isActiveMatch && !isFinishedMatch) return;
      const agg = aggregateClientEstimates(rows);
      if (isActiveMatch) {
        potencial.push(agg);
        estimatesComValorPotencial += rows.filter(r => Number(r.custo_medio_rpa ?? 0) > 0).length;
      }
      if (isFinishedMatch) realizado.push(agg);
    });

    const mrrPotencial = potencial.reduce((s, a) => s + a.recorrenteComMargemSum, 0);
    const mrrRealizado = realizado.reduce((s, a) => s + a.recorrenteComMargemSum, 0);

    // Recorrente Médio por Cliente: MRR Potencial / total de estimativas no bloco "Proposta"
    // que passam nos filtros da tela, com valor > 0.
    const recorrenteMedio = estimatesComValorPotencial > 0 ? mrrPotencial / estimatesComValorPotencial : 0;
    const roiMedio = avg(potencial.map(a => a.roiAvg));
    const retornoAnualMedio = avg(potencial.map(a => a.retornoAnualSum));
    const paybackMedio = avg(potencial.map(a => a.paybackAvg));

    const fteDiffs = (list: typeof potencial) => list.map(a => a.fteAsIsSum - a.fteToBeSum);
    const fteLiberadoPotencial: SumAvg = {
      sum: fteDiffs(potencial).reduce((s, v) => s + v, 0),
      avg: avg(fteDiffs(potencial)),
    };
    const fteLiberadoRealizado: SumAvg = {
      sum: fteDiffs(realizado).reduce((s, v) => s + v, 0),
      avg: avg(fteDiffs(realizado)),
    };

    return { mrrPotencial, mrrRealizado, recorrenteMedio, roiMedio, retornoAnualMedio, paybackMedio, fteLiberadoPotencial, fteLiberadoRealizado };
  }, [estimates, propostaIds, filteredFinishedCards, latestCardByClientId]);

  // Histórico guarda o NOME da coluna na época do evento, não o id — para saber se uma
  // etapa histórica era ativa, usamos o bloco atual da coluna com aquele nome.
  const blockKeyByColumnName = useMemo(
    () => new Map(columns.map(c => [c.name, c.blockKey])),
    [columns]
  );
  const isInactiveStageName = (name: string) => {
    const blockKey = blockKeyByColumnName.get(name);
    return blockKey === 'cancelado' || blockKey === 'finalizado';
  };

  // ── indicador 09: aging médio por etapa ────────────────────────────────────
  const aging = useMemo<AgingStage[]>(() => {
    const activeIds = new Set(filteredActiveCards.map(c => c.id));
    const eventsByCard = new Map<string, MovedHistoryEntry[]>();
    movedHistory.forEach(h => {
      if (!activeIds.has(h.cardId)) return;
      if (!eventsByCard.has(h.cardId)) eventsByCard.set(h.cardId, []);
      eventsByCard.get(h.cardId)!.push(h);
    });

    const durationsByStage = new Map<string, number[]>();
    const pushSegment = (stage: string, start: Date, end: Date) => {
      if (!stage || isInactiveStageName(stage)) return;
      const days = (end.getTime() - start.getTime()) / DAY_MS;
      if (days < 0) return;
      if (!durationsByStage.has(stage)) durationsByStage.set(stage, []);
      durationsByStage.get(stage)!.push(days);
    };

    const now = new Date();
    filteredActiveCards.forEach(card => {
      const events = (eventsByCard.get(card.id) ?? [])
        .slice()
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      let cursor = new Date(card.createdAt);
      let cursorStage = events.length > 0 ? events[0].oldValue : cardColumnName(card);
      events.forEach(ev => {
        const segmentEnd = new Date(ev.createdAt);
        pushSegment(cursorStage, cursor, segmentEnd);
        cursor = segmentEnd;
        cursorStage = ev.newValue;
      });
      pushSegment(cursorStage, cursor, now);
    });

    return [...columns]
      .sort((a, b) => a.position - b.position)
      .filter(col => col.blockKey !== 'cancelado' && col.blockKey !== 'finalizado')
      .map(col => ({
        name: col.name,
        avgDays: Math.round(avg(durationsByStage.get(col.name) ?? []) * 10) / 10,
        color: col.color || 'hsl(var(--primary))',
      }));
  }, [filteredActiveCards, movedHistory, columns, cardColumnName, blockKeyByColumnName]);

  return {
    loading: pipelineLoading || historyLoading || (canViewFinancial && financialLoading),
    canViewFinancial,
    filterOptions,
    pipelineTotal,
    leadsQuentes,
    mrrPotencial: financial.mrrPotencial,
    mrrRealizado: financial.mrrRealizado,
    recorrenteMedio: financial.recorrenteMedio,
    roiMedio: financial.roiMedio,
    retornoAnualMedio: financial.retornoAnualMedio,
    paybackMedio: financial.paybackMedio,
    fechamentosPrevistos,
    aging,
    fteLiberadoPotencial: financial.fteLiberadoPotencial,
    fteLiberadoRealizado: financial.fteLiberadoRealizado,
    taxaConversao,
  };
}
