import { useMemo } from 'react';
import { PipelineCard, PipelineColumn, isStale } from '@/types/pipeline';
import { Users, Flame, AlertTriangle, TrendingUp, Lock } from 'lucide-react';

interface Props {
  columns: PipelineColumn[];
  cards: PipelineCard[];
}

const INACTIVE_COLUMNS = ['CANCELADO', 'FINALIZADO'];

function fmt(v: number) {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}k`;
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

export function IndicatorsBar({ columns, cards }: Props) {
  const inactiveColumnIds = useMemo(
    () => new Set(columns.filter(c => INACTIVE_COLUMNS.includes(c.name)).map(c => c.id)),
    [columns]
  );

  const activeCards = cards.filter(c => !inactiveColumnIds.has(c.columnId));

  const hot = activeCards.filter(c => c.temperature === 'quente').length;
  const atRisk = activeCards.filter(c => c.blocked || isStale(c)).length;
  const totalValue = activeCards.reduce((s, c) => s + c.estimatedValue, 0);
  const blocked = activeCards.filter(c => c.blocked).length;

  const indicators = [
    { label: 'No pipeline', value: activeCards.length, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Quentes', value: hot, icon: Flame, color: 'text-red-600', bg: 'bg-red-50' },
    { label: 'Em risco', value: atRisk, icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Valor potencial', value: fmt(totalValue), icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Travados', value: blocked, icon: Lock, color: 'text-rose-600', bg: 'bg-rose-50' },
  ];

  return (
    <div className="flex gap-3 flex-wrap">
      {indicators.map(ind => (
        <div key={ind.label} className="flex items-center gap-2.5 bg-card border border-border rounded-lg px-4 py-2.5 flex-1 min-w-32">
          <div className={`p-1.5 rounded-md ${ind.bg}`}>
            <ind.icon className={`w-4 h-4 ${ind.color}`} />
          </div>
          <div>
            <p className="text-lg font-bold text-foreground leading-none">{ind.value}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{ind.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
