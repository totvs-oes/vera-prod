import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Pencil, Trash2, Gauge, Lock, Users2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CustomIndicator, COLOR_CLASSES, ColorOption, formatIndicatorValue } from '@/types/customIndicator';
import { INDICATOR_ICONS } from '@/lib/custom-indicator-icons';
import { IndicatorChart } from './IndicatorChart';
import { SeriesPoint, MatrixData, BubbleData, ParallelData, SlopeData, BoxPlotData } from '@/lib/custom-indicator-engine';

interface Props {
  indicator: CustomIndicator;
  value: number;
  points: SeriesPoint[];
  matrixData?: MatrixData;
  bubbleData?: BubbleData;
  parallelData?: ParallelData;
  slopeData?: SlopeData;
  boxPlotData?: BoxPlotData;
  groupLabel?: string;
  canManage: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export function IndicatorCard({
  indicator, value, points, matrixData, bubbleData, parallelData, slopeData, boxPlotData,
  groupLabel, canManage, onEdit, onDelete,
}: Props) {
  // Só quem pode gerenciar o indicador (dono ou admin) pode arrastar — um compartilhado por
  // outra pessoa não pode ter a posição alterada por você (o backend rejeitaria com 403).
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: indicator.id,
    disabled: !canManage,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const Icon = INDICATOR_ICONS[indicator.icon as keyof typeof INDICATOR_ICONS] ?? Gauge;
  const classes = COLOR_CLASSES[indicator.color as ColorOption] ?? COLOR_CLASSES.primary;
  const isChart = indicator.config.visualization === 'chart';

  const dragHandle = canManage ? (
    <button
      type="button"
      {...attributes}
      {...listeners}
      className="cursor-grab active:cursor-grabbing touch-none text-muted-foreground/40 hover:text-muted-foreground transition-colors shrink-0"
      title="Arrastar para reordenar"
    >
      <GripVertical className="w-3.5 h-3.5" />
    </button>
  ) : (
    <span className="w-3.5 h-3.5 shrink-0" />
  );

  const visibilityBadge = (
    <span
      className="text-muted-foreground/40 shrink-0"
      title={indicator.shared ? 'Compartilhado — todo mundo vê' : 'Privado — só você vê'}
    >
      {indicator.shared ? <Users2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
    </span>
  );

  const controls = canManage && (
    <div className="hidden group-hover:flex items-center gap-1">
      <button
        onClick={onEdit}
        className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors"
        aria-label="Editar indicador"
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>
      <button
        onClick={onDelete}
        className="p-1 rounded text-muted-foreground hover:text-destructive transition-colors"
        aria-label="Excluir indicador"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  if (isChart) {
    return (
      <div ref={setNodeRef} style={style} className="glass-card p-4 space-y-3 group relative sm:col-span-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {dragHandle}
            <span className={cn('inline-flex p-1.5 rounded-md', classes.bg)}>
              <Icon className={cn('w-3.5 h-3.5', classes.color)} />
            </span>
            <p className="text-xs font-medium text-foreground">{indicator.name}</p>
            {visibilityBadge}
          </div>
          {controls}
        </div>
        <IndicatorChart
          chartType={indicator.config.chartType ?? 'bar'}
          data={points}
          matrixData={matrixData}
          stacked={indicator.config.stacked}
          bubbleData={bubbleData}
          bubbleXField={indicator.config.bubbleXField}
          bubbleYField={indicator.config.bubbleYField}
          bubbleSizeField={indicator.config.bubbleSizeField}
          parallelData={parallelData}
          slopeData={slopeData}
          slopeFieldA={indicator.config.slopeFieldA}
          slopeFieldB={indicator.config.slopeFieldB}
          boxPlotData={boxPlotData}
          field={indicator.config.field}
          aggregation={indicator.config.aggregation}
          valueFormatter={v => formatIndicatorValue(indicator.config.aggregation, indicator.config.field, v)}
        />
      </div>
    );
  }

  return (
    <div ref={setNodeRef} style={style} className="glass-card p-4 space-y-3 group relative">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-1.5">
          {dragHandle}
          <span className={cn('inline-flex p-2 rounded-lg', classes.bg)}>
            <Icon className={cn('w-4 h-4', classes.color)} />
          </span>
          {visibilityBadge}
        </div>
        {controls}
      </div>
      <div>
        <p className="text-xl font-bold text-foreground leading-none">
          {formatIndicatorValue(indicator.config.aggregation, indicator.config.field, value)}
        </p>
        <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">
          {indicator.name}
          {groupLabel && <span className="text-muted-foreground/60"> · {groupLabel}</span>}
        </p>
      </div>
    </div>
  );
}
