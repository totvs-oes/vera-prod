import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { cn } from '@/lib/utils';
import { PipelineCard, PipelineColumn } from '@/types/pipeline';
import { KanbanCard } from './KanbanCard';
import { Plus } from 'lucide-react';

interface Props {
  column: PipelineColumn;
  cards: PipelineCard[];
  onAddCard: () => void;
  onCardClick: (card: PipelineCard) => void;
  canAdd?: boolean;
}

export function KanbanColumn({ column, cards, onAddCard, onCardClick, canAdd = true }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <div className="flex flex-col w-[272px] shrink-0 rounded-xl border border-border bg-muted/20">
      {/* Column header */}
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border">
        <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: column.color }} />
        <span className="flex-1 text-[11px] font-bold text-foreground uppercase tracking-wide truncate">
          {column.name}
        </span>
        <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full font-medium">
          {cards.length}
        </span>
        {canAdd && (
          <button
            onClick={onAddCard}
            className="text-muted-foreground hover:text-foreground transition-colors"
            title="Adicionar cliente"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Cards area */}
      <SortableContext items={cards.map(c => c.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn(
            'flex-1 p-2 space-y-2 overflow-y-auto min-h-28 transition-colors',
            isOver && 'bg-primary/5',
          )}
          style={{ maxHeight: 'calc(100vh - 260px)' }}
        >
          {cards.map(card => (
            <KanbanCard key={card.id} card={card} onClick={() => onCardClick(card)} isFinalizados={column.name.toLowerCase() === 'finalizados'} />
          ))}
          {cards.length === 0 && (
            <div className={cn(
              'flex items-center justify-center py-8 rounded-lg border-2 border-dashed text-xs text-muted-foreground',
              isOver ? 'border-primary/40 bg-primary/5' : 'border-border',
            )}>
              Solte aqui
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  );
}
