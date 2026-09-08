import { useMemo } from 'react';
import { PipelineCard, PipelineColumn, isStale } from '@/types/pipeline';
import { Users, Flame, AlertTriangle, Lock } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export type IndicatorFilter = 'quentes' | 'em_risco' | 'travados' | null;

interface Props {
  columns: PipelineColumn[];
  cards: PipelineCard[];
  activeFilter: IndicatorFilter;
  onFilter: (f: IndicatorFilter) => void;
}

const INACTIVE_COLUMNS = ['CANCELADO', 'FINALIZADO'];

const DESCRIPTIONS: Record<string, string> = {
  'No pipeline': 'Total de clientes ativos em todas as etapas, excluindo cancelados e finalizados. Clique para limpar filtro.',
  'Quentes':     'Clientes com temperatura marcada como Quente — alta probabilidade de conversão no curto prazo. Clique para filtrar.',
  'Em risco':    'Clientes bloqueados ou sem atualização há mais de 7 dias — requerem atenção imediata. Clique para filtrar.',
  'Travados':    'Clientes com impedimento registrado que impede o avanço no processo. Clique para filtrar.',
};

export function IndicatorsBar({ columns, cards, activeFilter, onFilter }: Props) {
  const inactiveColumnIds = useMemo(
    () => new Set(columns.filter(c => INACTIVE_COLUMNS.includes(c.name)).map(c => c.id)),
    [columns]
  );

  const activeCards = cards.filter(c => !inactiveColumnIds.has(c.columnId));

  const hot = activeCards.filter(c => c.temperature === 'quente').length;
  const atRisk = activeCards.filter(c => c.blocked || isStale(c)).length;
  const blocked = activeCards.filter(c => c.blocked).length;

  const indicators: { label: string; key: IndicatorFilter; value: number; icon: React.ElementType; color: string; bg: string; ring: string }[] = [
    { label: 'No pipeline', key: null,        value: activeCards.length, icon: Users,         color: 'text-blue-600',  bg: 'bg-blue-50',   ring: 'ring-blue-400'  },
    { label: 'Quentes',     key: 'quentes',   value: hot,                icon: Flame,         color: 'text-red-600',   bg: 'bg-red-50',    ring: 'ring-red-400'   },
    { label: 'Em risco',    key: 'em_risco',  value: atRisk,             icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50',  ring: 'ring-amber-400' },
    { label: 'Travados',    key: 'travados',  value: blocked,            icon: Lock,          color: 'text-rose-600',  bg: 'bg-rose-50',   ring: 'ring-rose-400'  },
  ];

  const handleClick = (key: IndicatorFilter) => {
    // 'No pipeline' always clears; others toggle
    if (key === null || activeFilter === key) onFilter(null);
    else onFilter(key);
  };

  return (
    <div className="flex items-center gap-2 flex-wrap bg-card border border-border rounded-lg px-3 py-1.5">
      {indicators.map(ind => {
        const isActive = ind.key !== null && activeFilter === ind.key;
        return (
          <Tooltip key={ind.label} delayDuration={300}>
            <TooltipTrigger asChild>
              <button
                onClick={() => handleClick(ind.key)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-left transition-colors cursor-pointer',
                  'hover:bg-muted',
                  isActive ? `bg-muted ring-1 ${ind.ring}` : ''
                )}
              >
                <ind.icon className={`w-3.5 h-3.5 shrink-0 ${ind.color}`} />
                <span className="text-sm font-bold text-foreground leading-none">{ind.value}</span>
                <span className="text-xs text-muted-foreground leading-none">{ind.label}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-56 text-xs text-center">
              {DESCRIPTIONS[ind.label]}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
