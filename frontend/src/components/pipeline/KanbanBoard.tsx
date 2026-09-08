import { useState, useMemo } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { PipelineCard, PipelineColumn, PIPELINE_BLOCKS } from '@/types/pipeline';
import { KanbanColumn } from './KanbanColumn';
import { KanbanCard } from './KanbanCard';

interface Props {
  columns: PipelineColumn[];
  cards: PipelineCard[];
  onMove: (cardId: string, newColumnId: string, newPosition: number) => void;
  onAddCard: (columnId: string) => void;
  onCardClick: (card: PipelineCard) => void;
  setCards: React.Dispatch<React.SetStateAction<PipelineCard[]>>;
  canAdd?: boolean;
}

export function KanbanBoard({ columns, cards, onMove, onAddCard, onCardClick, setCards, canAdd = true }: Props) {
  const [activeCard, setActiveCard] = useState<PipelineCard | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const cardsByColumn = useMemo(() => {
    const map: Record<string, PipelineCard[]> = {};
    columns.forEach(col => { map[col.id] = []; });
    [...cards]
      .sort((a, b) => a.position - b.position)
      .forEach(card => {
        if (map[card.columnId]) map[card.columnId].push(card);
      });
    return map;
  }, [columns, cards]);

  // Colunas já vêm ordenadas por position; filtrar por bloco preserva essa ordem dentro do grupo.
  const blocksWithColumns = useMemo(
    () => PIPELINE_BLOCKS
      .map(block => ({ ...block, cols: columns.filter(c => c.blockKey === block.key) }))
      .filter(block => block.cols.length > 0),
    [columns]
  );

  const findColumn = (id: string): string | null => {
    // id is a card id?
    const card = cards.find(c => c.id === id);
    if (card) return card.columnId;
    // id is a column id?
    if (columns.find(c => c.id === id)) return id;
    return null;
  };

  const handleDragStart = ({ active }: DragStartEvent) => {
    setActiveCard(cards.find(c => c.id === active.id) ?? null);
  };

  const handleDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const activeCol = findColumn(active.id as string);
    const overCol = findColumn(over.id as string);
    if (!activeCol || !overCol || activeCol === overCol) return;

    // Move card to new column optimistically in local state
    setCards(prev => {
      const moving = prev.find(c => c.id === active.id);
      if (!moving) return prev;
      const targetCards = prev.filter(c => c.columnId === overCol).sort((a, b) => a.position - b.position);
      const overCardIndex = targetCards.findIndex(c => c.id === over.id);
      const newPosition = overCardIndex >= 0 ? overCardIndex : targetCards.length;
      return prev.map(c =>
        c.id === active.id ? { ...c, columnId: overCol, position: newPosition } : c
      );
    });
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    // Capture original column from activeCard BEFORE clearing it
    const originalColumnId = activeCard?.columnId ?? null;
    setActiveCard(null);
    if (!over || !originalColumnId) return;

    const cardId = active.id as string;
    const overId = over.id as string;

    const targetColumnId = findColumn(overId);
    if (!targetColumnId) return;

    const isCrossColumn = targetColumnId !== originalColumnId;

    if (isCrossColumn) {
      // handleDragOver already moved the card in state; compute position among OTHER cards
      const targetCards = (cardsByColumn[targetColumnId] ?? []).filter(c => c.id !== cardId);
      const overCardIndex = targetCards.findIndex(c => c.id === overId);
      const newPosition = overCardIndex >= 0 ? overCardIndex : targetCards.length;
      onMove(cardId, targetColumnId, newPosition);
    } else {
      // Same column reorder
      const colCards = cardsByColumn[targetColumnId] ?? [];
      const oldIndex = colCards.findIndex(c => c.id === cardId);
      const newIndex = colCards.findIndex(c => c.id === overId);
      if (oldIndex === newIndex || newIndex === -1) return;
      const reordered = arrayMove(colCards, oldIndex, newIndex);
      setCards(prev => {
        const others = prev.filter(c => c.columnId !== targetColumnId);
        return [...others, ...reordered.map((c, i) => ({ ...c, position: i }))];
      });
      onMove(cardId, targetColumnId, newIndex);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-6 overflow-x-auto pb-4 h-full">
        {blocksWithColumns.map(block => (
          <div key={block.key} className="flex flex-col shrink-0">
            <div className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wide text-white">
              {block.name}
            </div>
            <div className="flex gap-4">
              {block.cols.map(col => (
                <KanbanColumn
                  key={col.id}
                  column={col}
                  cards={cardsByColumn[col.id] ?? []}
                  onAddCard={() => onAddCard(col.id)}
                  onCardClick={onCardClick}
                  canAdd={canAdd}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeCard && <KanbanCard card={activeCard} onClick={() => {}} overlay />}
      </DragOverlay>
    </DndContext>
  );
}
