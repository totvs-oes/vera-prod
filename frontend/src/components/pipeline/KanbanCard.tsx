import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { PipelineCard, calcScore, isStale, isSaleOverdue, Priority, Temperature, Technology } from '@/types/pipeline';
import { AlertTriangle, Lock, Clock } from 'lucide-react';

const TEMP_DOT: Record<Temperature, string> = {
  quente: 'bg-red-500',
  morno: 'bg-amber-400',
  frio: 'bg-blue-400',
};

const PRIORITY_BADGE: Record<Priority, string> = {
  alta: 'text-red-700 bg-red-100',
  media: 'text-amber-700 bg-amber-100',
  baixa: 'text-slate-600 bg-slate-100',
};

const PRIORITY_LABEL: Record<Priority, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

const TECH_BADGE: Record<Technology, string> = {
  RPA: 'text-blue-700 bg-blue-100',
  IA: 'text-purple-700 bg-purple-100',
};

interface Props {
  card: PipelineCard;
  onClick: () => void;
  overlay?: boolean;
  isFinalizados?: boolean;
}

export function KanbanCard({ card, onClick, overlay = false, isFinalizados = false }: Props) {
  const { user, can } = useAuth();
  // Mover card = editar no servidor; sem essa permissão o card não é arrastável.
  const canMove = user?.role === 'admin' || can('pipeline', 'edit');
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    disabled: overlay || !canMove,
  });

  const score = calcScore(card);
  const stale = isStale(card);
  const overdue = isSaleOverdue(card) && !isFinalizados;

  const scoreColor =
    score >= 70 ? 'bg-emerald-500' : score >= 40 ? 'bg-amber-400' : 'bg-rose-400';

  return (
    <div
      ref={overlay ? undefined : setNodeRef}
      style={overlay ? undefined : { transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'bg-card rounded-lg p-3 border border-border select-none group',
        !overlay && 'cursor-grab active:cursor-grabbing',
        isDragging && !overlay && 'opacity-40 shadow-lg',
        overlay && 'shadow-xl rotate-1 ring-2 ring-primary/30',
      )}
      {...(overlay ? {} : { ...attributes, ...listeners })}
      onClick={overlay ? undefined : onClick}
    >
      {/* Header */}
      <div className="flex items-start gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold text-foreground leading-tight line-clamp-2">
            {card.clientName}
          </p>
          {card.nomeFantasia && (
            <p className="text-[11px] leading-tight truncate mt-0.5">
              {card.nomeFantasia}
            </p>
          )}
        </div>
        <div className={cn('w-2.5 h-2.5 rounded-full shrink-0 mt-0.5', TEMP_DOT[card.temperature])} />
      </div>

      {/* Badges */}
      <div className="flex flex-wrap gap-1 mb-2">
        <span className={cn('text-[10px] px-1.5 py-0.5 rounded font-medium', PRIORITY_BADGE[card.priority])}>
          {PRIORITY_LABEL[card.priority]}
        </span>
        <span className={cn('text-[10px] px-1.5 py-0.5 rounded font-medium', TECH_BADGE[card.technology])}>
          {card.technology}
        </span>
        {card.blocked && (
          <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded font-medium text-rose-700 bg-rose-100">
            <Lock className="w-2.5 h-2.5" /> Travado
          </span>
        )}
        {stale && !card.blocked && (
          <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded font-medium text-orange-600 bg-orange-50">
            <Clock className="w-2.5 h-2.5" /> Parado
          </span>
        )}
        {overdue && (
          <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded font-medium text-red-700 bg-red-100">
            <AlertTriangle className="w-2.5 h-2.5" /> Prev. Vencida
          </span>
        )}
      </div>

      {/* Fast Assessment Responsible + Probable Sale Date */}
      {(card.fastAssessmentResponsible || card.probableSaleDate) && (
        <div className="mt-1 mb-2 space-y-0.5">
          {card.fastAssessmentResponsible && (
            <p className="text-[11px] truncate">
              <span className="font-medium text-foreground/60">Resp. FA:</span> {card.fastAssessmentResponsible}
            </p>
          )}
          {card.probableSaleDate && (
            <p className={cn('text-[11px]', overdue ? 'text-red-600 font-semibold' : 'text-muted-foreground')}>
              <span className={cn('font-medium', overdue ? 'text-red-600' : 'text-foreground/60')}>Dt. Est. Venda:</span>{' '}
              {new Date(card.probableSaleDate.slice(0, 10) + 'T00:00:00').toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' })}
            </p>
          )}
        </div>
      )}


      {/* Score bar */}
      <div className="flex items-center gap-1.5">
        <div className="flex-1 h-1 bg-muted rounded-full overflow-hidden">
          <div className={cn('h-full rounded-full transition-all', scoreColor)} style={{ width: `${score}%` }} />
        </div>
        <span className="text-[10px] font-medium w-6 text-right">{score}</span>
      </div>

      {/* Next step preview */}
      {card.nextStep && (
        <p className="mt-1.5 text-[10px] line-clamp-1 flex items-center gap-1">
          <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
          {card.nextStep}
        </p>
      )}
    </div>
  );
}
