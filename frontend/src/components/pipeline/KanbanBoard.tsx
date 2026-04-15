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
import { PipelineCard, PipelineColumn } from '@/types/pipeline';
import { KanbanColumn } from './KanbanColumn';
import { KanbanCard } from './KanbanCard';

interface Props {
  columns: PipelineColumn[];
  cards: PipelineCard[];
  onMove: (cardId: string, newColumnId: string, newPosition: number) => void;
  onAddCard: (columnId: string) => void;
  onCardClick: (card: PipelineCard) => void;
  setCards: React.Dispatch<React.SetStateAction<PipelineCard[]>>;
}

export function KanbanBoard({ columns, cards, onMove, onAddCard, onCardClick, setCards }: Props) {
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
    setActiveCard(null);
    if (!over) return;

    const cardId = active.id as string;
    const overId = over.id as string;

    const sourceCard = cards.find(c => c.id === cardId);
    if (!sourceCard) return;

    const targetColumnId = findColumn(overId) ?? sourceCard.columnId;
    const targetCards = cardsByColumn[targetColumnId] ?? [];

    let newPosition: number;
    const overCard = targetCards.find(c => c.id === overId);

    if (overCard && overId !== cardId) {
      const overIndex = targetCards.findIndex(c => c.id === overId);
      newPosition = overIndex;
    } else if (targetColumnId !== sourceCard.columnId) {
      newPosition = targetCards.length;
    } else {
      // Same column reorder
      const oldIndex = targetCards.findIndex(c => c.id === cardId);
      const newIndex = targetCards.findIndex(c => c.id === overId);
      if (oldIndex === newIndex || newIndex === -1) return;
      const reordered = arrayMove(targetCards, oldIndex, newIndex);
      setCards(prev => {
        const others = prev.filter(c => c.columnId !== targetColumnId);
        return [...others, ...reordered.map((c, i) => ({ ...c, position: i }))];
      });
      onMove(cardId, targetColumnId, newIndex);
      return;
    }

    onMove(cardId, targetColumnId, newPosition);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4 h-full">
        {columns.map(col => (
          <KanbanColumn
            key={col.id}
            column={col}
            cards={cardsByColumn[col.id] ?? []}
            onAddCard={() => onAddCard(col.id)}
            onCardClick={onCardClick}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeCard && <KanbanCard card={activeCard} onClick={() => {}} overlay />}
      </DragOverlay>
    </DndContext>
  );
}
