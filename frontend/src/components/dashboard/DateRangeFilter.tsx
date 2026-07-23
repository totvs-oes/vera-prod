import { useState } from 'react';
import { CalendarIcon, X } from 'lucide-react';
import { DateRange } from 'react-day-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';

interface Props {
  from: Date | null;
  to: Date | null;
  onChange: (from: Date | null, to: Date | null) => void;
  label?: string;
}

const fmt = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

export function DateRangeFilter({ from, to, onChange, label = 'Período' }: Props) {
  const [open, setOpen] = useState(false);

  const range: DateRange | undefined = from || to ? { from: from ?? undefined, to: to ?? undefined } : undefined;

  const summary = from && to
    ? `${fmt(from)} – ${fmt(to)}`
    : from
      ? `A partir de ${fmt(from)}`
      : to
        ? `Até ${fmt(to)}`
        : 'Todo o período';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm flex items-center gap-2 text-left focus:outline-none focus:ring-1 focus:ring-ring transition-colors"
        >
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground shrink-0">{label}</span>
          <CalendarIcon className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
          <span className={cn('flex-1 truncate', !from && !to && 'text-muted-foreground')}>{summary}</span>
          {(from || to) && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => { e.stopPropagation(); onChange(null, null); }}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          numberOfMonths={2}
          defaultMonth={from ?? undefined}
          selected={range}
          onSelect={(r) => onChange(r?.from ?? null, r?.to ?? null)}
        />
        {(from || to) && (
          <div className="border-t border-border p-2">
            <button
              type="button"
              onClick={() => { onChange(null, null); setOpen(false); }}
              className="w-full text-xs text-muted-foreground hover:text-foreground text-center transition-colors"
            >
              Limpar
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
