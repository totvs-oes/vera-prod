import { useState, useMemo } from 'react';
import AppLayout from '@/components/AppLayout';
import { PipelineProvider, usePipeline } from '@/context/PipelineContext';
import { KanbanBoard } from '@/components/pipeline/KanbanBoard';
import { IndicatorsBar } from '@/components/pipeline/IndicatorsBar';
import { PipelineFilters, FilterState } from '@/components/pipeline/PipelineFilters';
import { CardDetailModal } from '@/components/pipeline/CardDetailModal';
import { PipelineCard } from '@/types/pipeline';
import { Loader2, Plus } from 'lucide-react';

function PipelineContent() {
  const { columns, cards, loading, moveCard, setCards } = usePipeline();

  const [filters, setFilters] = useState<FilterState>({
    search: '',
    columnId: '',
    temperature: '',
    priority: '',
    technology: '',
    responsible: '',
  });

  const [selectedCard, setSelectedCard] = useState<PipelineCard | null | undefined>(undefined); // undefined = closed, null = new
  const [newCardColumnId, setNewCardColumnId] = useState<string>('');

  const responsibles = useMemo(
    () => [...new Set(cards.map(c => c.responsible).filter(Boolean))].sort(),
    [cards]
  );

  const filteredCards = useMemo(() => {
    return cards.filter(card => {
      if (filters.search && !card.clientName.toLowerCase().includes(filters.search.toLowerCase())) return false;
      if (filters.columnId && card.columnId !== filters.columnId) return false;
      if (filters.temperature && card.temperature !== filters.temperature) return false;
      if (filters.priority && card.priority !== filters.priority) return false;
      if (filters.technology && card.technology !== filters.technology) return false;
      if (filters.responsible && card.responsible !== filters.responsible) return false;
      return true;
    });
  }, [cards, filters]);

  const handleAddCard = (columnId: string) => {
    setNewCardColumnId(columnId);
    setSelectedCard(null);
  };

  const handleCardClick = (card: PipelineCard) => {
    setSelectedCard(card);
  };

  const handleCloseModal = () => {
    setSelectedCard(undefined);
    setNewCardColumnId('');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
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
        <button
          onClick={() => handleAddCard(columns[0]?.id ?? '')}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Novo cliente
        </button>
      </div>

      {/* Indicators */}
      <div className="shrink-0">
        <IndicatorsBar columns={columns} cards={cards} />
      </div>

      {/* Filters */}
      <div className="shrink-0">
        <PipelineFilters
          filters={filters}
          onChange={setFilters}
          columns={columns}
          responsibles={responsibles}
        />
      </div>

      {/* Board */}
      <div className="flex-1 min-h-0">
        <KanbanBoard
          columns={columns}
          cards={filteredCards}
          onMove={moveCard}
          onAddCard={handleAddCard}
          onCardClick={handleCardClick}
          setCards={setCards}
        />
      </div>

      {/* Modal */}
      {selectedCard !== undefined && (
        <CardDetailModal
          card={selectedCard}
          defaultColumnId={newCardColumnId || columns[0]?.id}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
}

export default function Pipeline() {
  return (
    <AppLayout>
      <PipelineProvider>
        <PipelineContent />
      </PipelineProvider>
    </AppLayout>
  );
}
