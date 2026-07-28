import { useState, useMemo, useEffect } from 'react';
import AppLayout from '@/components/AppLayout';
import { useLocation } from 'react-router-dom';
import { usePipeline } from '@/context/PipelineContext';
import { KanbanBoard } from '@/components/pipeline/KanbanBoard';
import { IndicatorsBar, IndicatorFilter } from '@/components/pipeline/IndicatorsBar';
import { PipelineFilters, FilterState } from '@/components/pipeline/PipelineFilters';
import { CardDetailModal } from '@/components/pipeline/CardDetailModal';
import { ColumnManagerModal } from '@/components/pipeline/ColumnManagerModal';
import { PipelineCard, PipelineColumn, TEMP_LABELS, PRIORITY_LABELS, calcScore, isStale } from '@/types/pipeline';
import { Loader2, Plus, Columns, Download } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { apiGetEstimates, apiGetClient } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import * as XLSX from 'xlsx';

function PipelineContent() {
  const { columns, cards, loading, moveCard, setCards } = usePipeline();
  const { can, user } = useAuth();
  const canWrite = user?.role === 'admin' || can('pipeline', 'write');
  const location = useLocation();

  const [filters, setFilters] = useState<FilterState>({
    search: '',
    columnId: '',
    temperature: '',
    priority: '',
    technology: '',
    responsible: '',
    saleMonth: '',
  });

  const [selectedCard, setSelectedCard] = useState<PipelineCard | null | undefined>(undefined);
  const [newCardColumnId, setNewCardColumnId] = useState<string>('');
  const [columnManager, setColumnManager] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [indicatorFilter, setIndicatorFilter] = useState<IndicatorFilter>(null);

  // Apply state passed via navigation (from AdminHome or Reunioes)
  useEffect(() => {
    const state = location.state as { openCardId?: string; indicatorFilter?: IndicatorFilter } | null;
    if (!state) return;

    if (state.indicatorFilter) {
      setIndicatorFilter(state.indicatorFilter);
      window.history.replaceState({}, '');
    }

    if (state.openCardId && !loading) {
      const card = cards.find(c => c.id === state.openCardId);
      if (card) {
        setSelectedCard(card);
        window.history.replaceState({}, '');
      }
    }
  }, [location.state, cards, loading]);

  const visibleColumns = useMemo(() => columns.filter(c => !c.hidden), [columns]);

  const responsibles = useMemo(
    () => [
      ...new Set(cards.map(c => c.fastAssessmentResponsible).filter(Boolean)),
    ].sort(),
    [cards]
  );

  const inactiveColIds = useMemo(
    () => new Set(columns.filter(c => ['CANCELADO', 'FINALIZADO'].includes(c.name.toUpperCase())).map(c => c.id)),
    [columns]
  );

  const filteredCards = useMemo(() => {
    return cards.filter(card => {
      // Indicator filter — exclui colunas inativas (igual ao IndicatorsBar)
      if (indicatorFilter && inactiveColIds.has(card.columnId)) return false;
      if (indicatorFilter === 'quentes'  && card.temperature !== 'quente') return false;
      if (indicatorFilter === 'em_risco' && !card.blocked && !isStale(card)) return false;
      if (indicatorFilter === 'travados' && !card.blocked) return false;

      if (filters.search) {
        const q = filters.search.toLowerCase();
        const matchName = card.clientName.toLowerCase().includes(q);
        const matchFantasia = card.nomeFantasia?.toLowerCase().includes(q) ?? false;
        if (!matchName && !matchFantasia) return false;
      }
      if (filters.columnId && card.columnId !== filters.columnId) return false;
      if (filters.temperature && card.temperature !== filters.temperature) return false;
      if (filters.priority && card.priority !== filters.priority) return false;
      if (filters.technology && card.technology !== filters.technology) return false;
      if (filters.responsible && card.fastAssessmentResponsible !== filters.responsible) return false;
      if (filters.saleMonth) {
        if (!card.probableSaleDate) return false;
        const cardMonth = card.probableSaleDate.slice(0, 7); // 'YYYY-MM'
        if (cardMonth !== filters.saleMonth) return false;
      }
      return true;
    });
  }, [cards, filters, indicatorFilter, inactiveColIds]);

  const handleAddCard = (columnId: string) => {
    setNewCardColumnId(columnId);
    setSelectedCard(null);
  };

  const handleCardClick = (card: PipelineCard) => setSelectedCard(card);
  const handleCloseModal = () => { setSelectedCard(undefined); setNewCardColumnId(''); };

  const hiddenCount = columns.filter(c => c.hidden).length;

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      debugger
      const colMap = new Map<string, PipelineColumn>(columns.map(c => [c.id, c]));

      const sortedCards = filteredCards.slice().sort((a, b) => {
        const colA = colMap.get(a.columnId)?.position ?? 999;
        const colB = colMap.get(b.columnId)?.position ?? 999;
        return colA !== colB ? colA - colB : a.position - b.position;
      });

      // ── Sheet 1: Pipeline ──────────────────────────────────────────────────
      const pipelineRows = sortedCards.map(card => ({
        'Coluna':                    colMap.get(card.columnId)?.name ?? '',
        'Cliente':                   card.clientName,
        'Nome Fantasia':             card.nomeFantasia,
        'Responsável':               card.responsible,
        'Resp. V.E.R.A':             card.fastAssessmentResponsible,
        'Tecnologia':                card.technology,
        'Temperatura':               TEMP_LABELS[card.temperature] ?? card.temperature,
        'Prioridade':                PRIORITY_LABELS[card.priority] ?? card.priority,
        'Score Total (%)':           calcScore(card),
        'Score Potencial Financeiro': card.scoreFinancial,
        'Score Prob. Conversão':     card.scoreConversion,
        'Score Urgência':            card.scoreUrgency,
        'Valor Estimado (R$)':       card.estimatedValue,
        'Status Atual':              card.currentStatus,
        'Próximo Passo':             card.nextStep,
        'Data Provável de Venda':    card.probableSaleDate
          ? new Date(card.probableSaleDate.slice(0, 7) + '-01').toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' })
          : '',
        'Data da Próxima Reunião':   card.lastContactAt
          ? new Date(card.lastContactAt).toLocaleDateString('pt-BR')
          : '',
        'Bloqueado':                 card.blocked ? 'Sim' : 'Não',
        'Motivo Bloqueio':           card.blockedReason,
        'Motivo de Vitória / Perda': card.winReason,
        'Cliente T-Cloud':           card.clienteTCloud === true ? 'Sim' : card.clienteTCloud === false ? 'Não' : '',
        'Código T':                  card.codigoT,
        'Segmentos':                 card.segmento ?? '',
        'Cliente é de unidade?':     card.clienteUnidade === true ? 'Sim' : card.clienteUnidade === false ? 'Não' : '',
        'Unidade':                   card.unidadeNome ?? '',
        'Notas':                     card.notes,
        'Criado em':                 new Date(card.createdAt).toLocaleDateString('pt-BR'),
        'Atualizado em':             new Date(card.updatedAt).toLocaleDateString('pt-BR'),
      }));

      const wsPipeline = XLSX.utils.json_to_sheet(pipelineRows);
      wsPipeline['!cols'] = [
        { wch: 20 }, { wch: 30 }, { wch: 25 }, { wch: 22 }, { wch: 25 },
        { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 14 }, { wch: 22 },
        { wch: 20 }, { wch: 16 }, { wch: 18 }, { wch: 30 }, { wch: 30 },
        { wch: 20 }, { wch: 20 }, { wch: 10 }, { wch: 30 }, { wch: 28 },
        { wch: 14 }, { wch: 12 }, { wch: 20 }, { wch: 20 }, { wch: 40 },
        { wch: 14 }, { wch: 14 },
      ];

      // ── Sheet 2: Especificações Funcionais ─────────────────────────────────
      const clientIds = new Set(sortedCards.map(c => c.clientId).filter(Boolean) as string[]);
      const clientNames = new Set(sortedCards.map(c => c.clientName.toLowerCase()));

      const allEstimates = await apiGetEstimates();

      const relevantEstimates = allEstimates.filter(est => {
        if (est.client_id && clientIds.has(String(est.client_id))) return true;
        return clientNames.has((est.cliente ?? '').toLowerCase());
      });

      const specRows = relevantEstimates.map(est => ({
        'Cliente':              est.cliente ?? '',
        'Nome da Automação/Agente': est.nome ?? '',
        'Tipo':                 est.type === 'ai' ? 'LYNN - IA' : 'RPA',
        'Área':                 est.area ?? '',
        'Responsável':          est.responsavel ?? '',
        'Sistemas Utilizados':  est.sistemas_utilizados ?? '',
        'Passo a Passo':        est.passo_a_passo ?? '',
        'Link Especificação':   est.link_especificacao ?? '',
        'Documentação (h)':     Number(est.documentacao ?? 0),
        'Homologação (h)':      Number(est.homologacao ?? 0),
        'Op. Assistida (h)':    Number(est.operacao_assistida ?? 0),
        'Comentários':          est.comentarios ?? '',
      }));

      const wsSpec = XLSX.utils.json_to_sheet(specRows.length > 0 ? specRows : [{}]);
      wsSpec['!cols'] = [
        { wch: 28 }, { wch: 35 }, { wch: 12 }, { wch: 20 }, { wch: 25 },
        { wch: 35 }, { wch: 60 }, { wch: 40 }, { wch: 14 }, { wch: 14 },
        { wch: 14 }, { wch: 40 },
      ];

      // ── Sheet 3: Contatos ──────────────────────────────────────────────────
      const clientDataList = await Promise.all(
        [...clientIds].map(id => apiGetClient(id).catch(() => null))
      );

      // Map clientId → client data for quick lookup
      const clientDataMap = new Map(
        clientDataList
          .filter((d): d is NonNullable<typeof d> => d !== null)
          .map(d => [d.id, d])
      );

      const contactRows: Record<string, string>[] = [];
      for (const card of sortedCards) {
        const colName = colMap.get(card.columnId)?.name ?? '';
        const clientData = card.clientId ? clientDataMap.get(card.clientId) : null;
        const contacts = clientData?.contacts ?? [];

        if (contacts.length === 0) {
          contactRows.push({
            'Coluna':        colName,
            'Empresa':       card.clientName,
            'Nome Fantasia': card.nomeFantasia ?? '',
            'Nome':          '',
            'E-mail':        '',
            'Área':          '',
          });
        } else {
          for (const c of contacts) {
            contactRows.push({
              'Coluna':        colName,
              'Empresa':       card.clientName,
              'Nome Fantasia': card.nomeFantasia ?? '',
              'Nome':          c.nome,
              'E-mail':        c.email,
              'Área':          c.area,
            });
          }
        }
      }

      const wsContacts = XLSX.utils.json_to_sheet(contactRows.length > 0 ? contactRows : [{}]);
      wsContacts['!cols'] = [
        { wch: 20 }, { wch: 30 }, { wch: 25 }, { wch: 30 }, { wch: 35 }, { wch: 20 },
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, wsPipeline, 'Pipeline');
      XLSX.utils.book_append_sheet(wb, wsSpec, 'Especificações');
      XLSX.utils.book_append_sheet(wb, wsContacts, 'Contatos');

      const date = new Date().toISOString().slice(0, 10);
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pipeline_${date}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full gap-4 p-6">
        {/* Indicators bar */}
        <div className="flex gap-3 flex-wrap">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 flex-1 min-w-32 rounded-lg" />
          ))}
        </div>
        {/* Filters */}
        <div className="flex gap-2 flex-wrap">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-32 rounded-md" />
          ))}
        </div>
        {/* Kanban columns */}
        <div className="flex gap-4 overflow-x-auto flex-1">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-3 w-64 shrink-0">
              <Skeleton className="h-8 w-full rounded-lg" />
              {Array.from({ length: 3 }).map((_, j) => (
                <Skeleton key={j} className="h-24 w-full rounded-lg" />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-4 p-6 min-h-0">
      {/* Page header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-xl font-bold text-foreground">Pipeline</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Gestão visual de clientes por etapa</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            disabled={exporting}
            title={`Exportar ${filteredCards.length} card(s) para Excel`}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exporting
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <Download className="w-3.5 h-3.5" />
            }
            {exporting ? 'Exportando…' : 'Exportar'}
          </button>
          <button
            onClick={() => setColumnManager(true)}
            className="relative flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <Columns className="w-3.5 h-3.5" />
            Colunas
            {hiddenCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-[9px] font-bold text-white">
                {hiddenCount}
              </span>
            )}
          </button>
          {canWrite && (
            <button
              onClick={() => handleAddCard(visibleColumns[0]?.id ?? columns[0]?.id ?? '')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo cliente
            </button>
          )}
        </div>
      </div>

      {/* Indicators */}
      <div className="shrink-0">
        <IndicatorsBar
          columns={visibleColumns}
          cards={cards}
          activeFilter={indicatorFilter}
          onFilter={setIndicatorFilter}
        />
      </div>

      {/* Filters */}
      <div className="shrink-0">
        <PipelineFilters
          filters={filters}
          onChange={setFilters}
          columns={visibleColumns}
          responsibles={responsibles}
        />
      </div>

      {/* Board — só colunas visíveis */}
      <div className="flex-1 min-h-0">
        <KanbanBoard
          columns={visibleColumns}
          cards={filteredCards}
          onMove={moveCard}
          onAddCard={handleAddCard}
          onCardClick={handleCardClick}
          setCards={setCards}
          canAdd={canWrite}
        />
      </div>

      {selectedCard !== undefined && (
        <CardDetailModal
          card={selectedCard}
          defaultColumnId={newCardColumnId || visibleColumns[0]?.id || columns[0]?.id}
          onClose={handleCloseModal}
        />
      )}

      <ColumnManagerModal open={columnManager} onOpenChange={setColumnManager} />
    </div>
  );
}

export default function Pipeline() {
  return (
    <AppLayout>
      <PipelineContent />
    </AppLayout>
  );
}
