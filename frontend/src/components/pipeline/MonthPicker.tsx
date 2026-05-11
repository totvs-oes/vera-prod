import { useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarIcon } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

const MONTHS = [
  'Jan', 'Fev', 'Mar', 'Abr',
  'Mai', 'Jun', 'Jul', 'Ago',
  'Set', 'Out', 'Nov', 'Dez',
];

const MONTHS_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

interface Props {
  /** 'YYYY-MM' or null */
  value: string | null;
  onChange: (v: string | null) => void;
  placeholder?: string;
  triggerClassName?: string;
  disabled?: boolean;
}

export function MonthPicker({ value, onChange, placeholder = 'Selecionar mês', triggerClassName, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(() => {
    if (value) return parseInt(value.slice(0, 4));
    return currentYear;
  });

  const selectedYear = value ? parseInt(value.slice(0, 4)) : null;
  const selectedMonth = value ? parseInt(value.slice(5, 7)) - 1 : null;

  const handleSelect = (monthIdx: number) => {
    const mm = String(monthIdx + 1).padStart(2, '0');
    onChange(`${year}-${mm}`);
    setOpen(false);
  };

  const label = value
    ? `${MONTHS_FULL[parseInt(value.slice(5, 7)) - 1]} ${value.slice(0, 4)}`
    : null;

  return (
    <Popover open={disabled ? false : open} onOpenChange={disabled ? undefined : setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            'w-full h-8 rounded-md border border-border bg-background px-2.5 text-sm flex items-center gap-2 text-left focus:outline-none focus:ring-1 focus:ring-ring transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-muted/50',
            !value && 'text-muted-foreground',
            triggerClassName,
          )}
        >
          <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="flex-1 truncate">{label ?? placeholder}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-3" align="start">
        {/* Year navigation */}
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={() => setYear(y => y - 1)}
            className="p-1 rounded hover:bg-muted transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold">{year}</span>
          <button
            type="button"
            onClick={() => setYear(y => y + 1)}
            className="p-1 rounded hover:bg-muted transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Month grid */}
        <div className="grid grid-cols-3 gap-1">
          {MONTHS.map((m, i) => {
            const isSelected = selectedYear === year && selectedMonth === i;
            return (
              <button
                key={m}
                type="button"
                onClick={() => handleSelect(i)}
                className={cn(
                  'py-1.5 rounded-md text-xs font-medium transition-colors',
                  isSelected
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted text-foreground'
                )}
              >
                {m}
              </button>
            );
          })}
        </div>

        {/* Clear */}
        {value && (
          <button
            type="button"
            onClick={() => { onChange(null); setOpen(false); }}
            className="mt-3 w-full text-xs text-muted-foreground hover:text-foreground text-center transition-colors"
          >
            Limpar
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
