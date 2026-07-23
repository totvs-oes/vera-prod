import { X } from 'lucide-react';
import { MultiSelectFilter } from './MultiSelectFilter';
import { DateRangeFilter } from './DateRangeFilter';
import { DashboardFilters, EMPTY_DASHBOARD_FILTERS, FilterOptions } from '@/hooks/useDashboardIndicators';

interface Props {
  filters: DashboardFilters;
  onChange: (filters: DashboardFilters) => void;
  options: FilterOptions;
}

export function DashboardFiltersBar({ filters, onChange, options }: Props) {
  const hasActiveFilters =
    filters.clientIds.length > 0 || filters.segments.length > 0 ||
    filters.statuses.length > 0 || filters.dateFrom !== null || filters.dateTo !== null;

  return (
    <div className="glass-card p-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <MultiSelectFilter
          label="Clientes"
          options={options.clients.map(c => ({ value: c.id, label: c.name }))}
          selected={filters.clientIds}
          onChange={(clientIds) => onChange({ ...filters, clientIds })}
        />
        <MultiSelectFilter
          label="Segmento"
          options={options.segments.map(s => ({ value: s, label: s }))}
          selected={filters.segments}
          onChange={(segments) => onChange({ ...filters, segments })}
        />
        <MultiSelectFilter
          label="Status"
          options={options.statuses.map(s => ({ value: s, label: s }))}
          selected={filters.statuses}
          onChange={(statuses) => onChange({ ...filters, statuses })}
          searchable={false}
        />
        <DateRangeFilter
          from={filters.dateFrom}
          to={filters.dateTo}
          onChange={(dateFrom, dateTo) => onChange({ ...filters, dateFrom, dateTo })}
        />
      </div>
      {hasActiveFilters && (
        <button
          type="button"
          onClick={() => onChange(EMPTY_DASHBOARD_FILTERS)}
          className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="w-3 h-3" />
          Limpar filtros
        </button>
      )}
    </div>
  );
}
