import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { cn } from '@/lib/utils';
import { PipelineCard, PipelineColumn } from '@/types/pipeline';
import { KanbanCard } from './KanbanCard';
import { Plus, ChevronDown } from 'lucide-react';

interface Props {
  column: PipelineColumn;
  cards: PipelineCard[];
  onAddCard: () => void;
  onCardClick: (card: PipelineCard) => void;
  canAdd?: boolean;
}

export function KanbanColumn({ column, cards, onAddCard, onCardClick, canAdd = true }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={cn(
      'flex flex-col shrink-0 rounded-xl border border-border bg-muted/20 transition-all duration-200',
      collapsed ? 'w-12' : 'w-[272px]',
    )}>
      {/* Column header */}
      <div
        className={cn(
          'flex items-center gap-2 px-3 py-2.5 border-b border-border cursor-pointer select-none',
          collapsed && 'border-b-0 justify-center flex-col gap-1.5 py-3',
        )}
        onClick={() => setCollapsed(c => !c)}
        title={collapsed ? `Expandir: ${column.name}` : `Recolher: ${column.name}`}
      >
        {collapsed ? (
          <>
            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: column.color }} />
            <span
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide"
              style={{ writingMode: 'vertical-rl', textOrientation: 'mixed', transform: 'rotate(180deg)' }}
            >
              {column.name}
            </span>
            <span className="text-[10px] text-muted-foreground bg-muted px-1 py-0.5 rounded-full font-medium">
              {cards.length}
            </span>
          </>
        ) : (
          <>
            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: column.color }} />
            <span className="flex-1 text-[11px] font-bold text-foreground uppercase tracking-wide truncate">
              {column.name}
            </span>
            <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full font-medium">
              {cards.length}
            </span>
            {canAdd && (
              <button
                onClick={e => { e.stopPropagation(); onAddCard(); }}
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Adicionar cliente"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
          </>
        )}
      </div>

      {/* Cards area — hidden when collapsed */}
      {!collapsed && (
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
      )}

      {/* Drop target when collapsed so cards can still be moved into this column */}
      {collapsed && (
        <div
          ref={setNodeRef}
          className={cn(
            'flex-1 rounded-b-xl transition-colors min-h-8',
            isOver && 'bg-primary/10',
          )}
        />
      )}
    </div>
  );
}
