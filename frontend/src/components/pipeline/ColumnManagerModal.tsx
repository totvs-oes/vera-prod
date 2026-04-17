import { useState } from 'react';
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, verticalListSortingStrategy, useSortable, arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PipelineColumn } from '@/types/pipeline';
import { usePipeline } from '@/context/PipelineContext';
import { Columns, Plus, Trash2, Eye, EyeOff, GripVertical, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const COLORS = [
  '#3b82f6', '#8b5cf6', '#f59e0b', '#10b981',
  '#06b6d4', '#84cc16', '#ef4444', '#6b7280',
  '#f97316', '#ec4899', '#14b8a6', '#a855f7',
];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {COLORS.map(c => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          className="w-5 h-5 rounded-full border-2 transition-all"
          style={{
            backgroundColor: c,
            borderColor: value === c ? 'white' : 'transparent',
            boxShadow: value === c ? `0 0 0 2px ${c}` : 'none',
          }}
        />
      ))}
    </div>
  );
}

function ColumnRow({ column }: { column: PipelineColumn }) {
  const { updateColumn, deleteColumn, cards } = usePipeline();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(column.name);
  const [color, setColor] = useState(column.color);
  const [saving, setSaving] = useState(false);

  const cardCount = cards.filter(c => c.columnId === column.id).length;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: column.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    await updateColumn(column.id, { name: name.trim(), color });
    setSaving(false);
    setEditing(false);
  };

  const handleCancel = () => {
    setName(column.name);
    setColor(column.color);
    setEditing(false);
  };

  const handleToggleHidden = () => {
    updateColumn(column.id, { hidden: !column.hidden });
  };

  const handleDelete = async () => {
    if (cardCount > 0) return;
    await deleteColumn(column.id);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'rounded-lg border border-border bg-background transition-opacity',
        column.hidden && 'opacity-50',
      )}
    >
      {editing ? (
        <div className="p-3 space-y-3">
          <div className="flex gap-2 items-center">
            <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: color }} />
            <input
              autoFocus
              className="flex-1 h-8 rounded-md border border-border bg-muted px-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') handleCancel(); }}
            />
          </div>
          <ColorPicker value={color} onChange={setColor} />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleCancel}
              className="flex items-center gap-1 px-3 h-7 rounded-md border border-border text-xs text-muted-foreground hover:bg-muted transition-colors"
            >
              <X className="w-3 h-3" /> Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !name.trim()}
              className="flex items-center gap-1 px-3 h-7 rounded-md bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50 hover:bg-primary/90 transition-colors"
            >
              <Check className="w-3 h-3" /> Salvar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 px-3 py-2.5">
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing touch-none text-muted-foreground/50 hover:text-muted-foreground transition-colors shrink-0"
            title="Arrastar para reordenar"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </button>
          <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: column.color }} />
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex-1 text-sm text-left text-foreground hover:text-primary transition-colors truncate"
          >
            {column.name}
          </button>
          <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full shrink-0">
            {cardCount}
          </span>
          <button
            type="button"
            onClick={handleToggleHidden}
            title={column.hidden ? 'Mostrar coluna' : 'Ocultar coluna'}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            {column.hidden
              ? <EyeOff className="w-3.5 h-3.5" />
              : <Eye className="w-3.5 h-3.5" />
            }
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={cardCount > 0}
            title={cardCount > 0 ? 'Mova os cards antes de excluir' : 'Excluir coluna'}
            className="text-muted-foreground hover:text-rose-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

function NewColumnForm({ onDone }: { onDone: () => void }) {
  const { createColumn } = usePipeline();
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const col = await createColumn({ name: name.trim(), color });
    setSaving(false);
    if (col) {
      setName('');
      setColor(COLORS[0]);
      onDone();
    }
  };

  return (
    <div className="rounded-lg border border-primary/40 bg-primary/5 p-3 space-y-3">
      <p className="text-xs font-medium text-primary uppercase tracking-wide">Nova coluna</p>
      <div className="flex gap-2 items-center">
        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: color }} />
        <input
          autoFocus
          className="flex-1 h-8 rounded-md border border-border bg-background px-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Nome da coluna"
          onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') onDone(); }}
        />
      </div>
      <ColorPicker value={color} onChange={setColor} />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onDone}
          className="flex items-center gap-1 px-3 h-7 rounded-md border border-border text-xs text-muted-foreground hover:bg-muted transition-colors"
        >
          <X className="w-3 h-3" /> Cancelar
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !name.trim()}
          className="flex items-center gap-1 px-3 h-7 rounded-md bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50 hover:bg-primary/90 transition-colors"
        >
          <Check className="w-3 h-3" /> Criar
        </button>
      </div>
    </div>
  );
}

export function ColumnManagerModal({ open, onOpenChange }: Props) {
  const { columns, reorderColumns } = usePipeline();
  const [showNewForm, setShowNewForm] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, {
    activationConstraint: { distance: 5 },
  }));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = columns.findIndex(c => c.id === active.id);
    const newIndex = columns.findIndex(c => c.id === over.id);
    const reordered = arrayMove(columns, oldIndex, newIndex);
    reorderColumns(reordered.map(c => c.id));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md flex flex-col p-0 gap-0" style={{ maxHeight: '85vh' }}>
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
          <DialogTitle className="text-base flex items-center gap-2">
            <Columns className="w-4 h-4 text-primary" />
            Gerenciar Colunas
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Arraste <GripVertical className="inline w-3 h-3" /> para reordenar. Clique no nome para editar.
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={columns.map(c => c.id)} strategy={verticalListSortingStrategy}>
              {columns.map(col => (
                <ColumnRow key={col.id} column={col} />
              ))}
            </SortableContext>
          </DndContext>

          {showNewForm && (
            <NewColumnForm onDone={() => setShowNewForm(false)} />
          )}
        </div>

        <div className="px-5 py-4 border-t border-border shrink-0">
          {!showNewForm && (
            <button
              type="button"
              onClick={() => setShowNewForm(true)}
              className="w-full flex items-center justify-center gap-1.5 h-9 rounded-md border border-dashed border-border text-xs text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova coluna
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
