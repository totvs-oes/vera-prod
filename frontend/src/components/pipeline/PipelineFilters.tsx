import { Search, X } from 'lucide-react';
import { PipelineColumn } from '@/types/pipeline';
import { MonthPicker } from '@/components/pipeline/MonthPicker';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select as ShadcnSelect, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';

export interface FilterState {
  search: string;
  columnId: string;
  temperature: string;
  priority: string;
  technology: string;
  responsible: string;
  saleMonth: string; // format: 'YYYY-MM'
}

interface Props {
  filters: FilterState;
  onChange: (f: FilterState) => void;
  columns: PipelineColumn[];
  responsibles: string[];
}

const SELECT_ALL = '__all__';

function Select({ value, onChange, placeholder, options }: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
}) {
  return (
    <ShadcnSelect value={value || SELECT_ALL} onValueChange={v => onChange(v === SELECT_ALL ? '' : v)}>
      <SelectTrigger className="h-8 w-auto rounded-md border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring gap-1.5">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={SELECT_ALL}>{placeholder}</SelectItem>
        {options.map(o => (
          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </ShadcnSelect>
  );
}

const TEMPERATURE_OPTIONS = [
  { value: 'quente', label: 'Quente' },
  { value: 'morno', label: 'Morno' },
  { value: 'frio', label: 'Frio' },
];

const PRIORITY_OPTIONS = [
  { value: 'alta', label: 'Alta' },
  { value: 'media', label: 'Média' },
  { value: 'baixa', label: 'Baixa' },
];

const TECHNOLOGY_OPTIONS = [
  { value: 'RPA', label: 'RPA' },
  { value: 'IA', label: 'IA' },
];

const EMPTY: FilterState = { search: '', columnId: '', temperature: '', priority: '', technology: '', responsible: '', saleMonth: '' };

export function PipelineFilters({ filters, onChange, columns, responsibles }: Props) {
  const update = (key: keyof FilterState) => (value: string) =>
    onChange({ ...filters, [key]: value });

  const hasFilters = Object.values(filters).some(Boolean);

  // Chips de filtro ativo, com rótulo legível e remoção individual.
  const activeChips: { key: keyof FilterState; label: string }[] = [
    filters.search && { key: 'search' as const, label: `"${filters.search}"` },
    filters.columnId && { key: 'columnId' as const, label: columns.find(c => c.id === filters.columnId)?.name ?? filters.columnId },
    filters.temperature && { key: 'temperature' as const, label: TEMPERATURE_OPTIONS.find(o => o.value === filters.temperature)?.label ?? filters.temperature },
    filters.priority && { key: 'priority' as const, label: PRIORITY_OPTIONS.find(o => o.value === filters.priority)?.label ?? filters.priority },
    filters.technology && { key: 'technology' as const, label: TECHNOLOGY_OPTIONS.find(o => o.value === filters.technology)?.label ?? filters.technology },
    filters.responsible && { key: 'responsible' as const, label: filters.responsible },
    filters.saleMonth && { key: 'saleMonth' as const, label: filters.saleMonth },
  ].filter((c): c is { key: keyof FilterState; label: string } => !!c);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Buscar cliente..."
            value={filters.search}
            onChange={e => update('search')(e.target.value)}
            className="h-8 pl-8 pr-3 text-xs w-44"
          />
        </div>

        <Select
          value={filters.columnId}
          onChange={update('columnId')}
          placeholder="Todas as etapas"
          options={columns.map(c => ({ value: c.id, label: c.name }))}
        />

        <Select
          value={filters.temperature}
          onChange={update('temperature')}
          placeholder="Temperatura"
          options={TEMPERATURE_OPTIONS}
        />

        <Select
          value={filters.priority}
          onChange={update('priority')}
          placeholder="Prioridade"
          options={PRIORITY_OPTIONS}
        />

        <Select
          value={filters.technology}
          onChange={update('technology')}
          placeholder="Tecnologia"
          options={TECHNOLOGY_OPTIONS}
        />

        {responsibles.length > 0 && (
          <Select
            value={filters.responsible}
            onChange={update('responsible')}
            placeholder="Responsável"
            options={responsibles.map(r => ({ value: r, label: r }))}
          />
        )}

        <div className="w-44">
          <MonthPicker
            value={filters.saleMonth || null}
            onChange={v => update('saleMonth')(v ?? '')}
            placeholder="Prev. de venda"
          />
        </div>

        {hasFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onChange(EMPTY)}
            className="h-8 px-2.5 text-xs gap-1"
          >
            <X className="w-3.5 h-3.5" />
            Limpar
          </Button>
        )}
      </div>

      {/* Chips de filtro ativo — remoção individual */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeChips.map(chip => (
            <Badge key={chip.key} variant="secondary" className="gap-1 pr-1 font-normal">
              {chip.label}
              <button
                type="button"
                onClick={() => update(chip.key)('')}
                className="rounded-full p-0.5 hover:bg-background/60 transition-colors"
                aria-label={`Remover filtro ${chip.label}`}
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
