import { X } from 'lucide-react';
import { MultiSelectFilter } from '@/components/dashboard/MultiSelectFilter';
import { DateRangeFilter } from '@/components/dashboard/DateRangeFilter';
import { AtivoFilterSelect } from './AtivoFilterSelect';
import { PIPELINE_BLOCKS, BlockKey } from '@/types/pipeline';
import { IndicatorFilters, IndicatorTemperature, EMPTY_FILTERS, TEMPERATURE_LABELS } from '@/types/customIndicator';

interface Props {
  filters: IndicatorFilters;
  onChange: (filters: IndicatorFilters) => void;
  segments: string[];
}

// Filtros globais da tela "Meus Indicadores" — aplicam nos dados de todos os indicadores
// mostrados, em vez de cada um carregar seu próprio filtro (mesmo padrão do DashboardFiltersBar
// na Home).
export function IndicatorFiltersBar({ filters, onChange, segments }: Props) {
  const hasActiveFilters =
    filters.blocks.length > 0 || filters.temperature.length > 0 || filters.segments.length > 0 ||
    filters.dateFrom !== null || filters.dateTo !== null || filters.ativo !== 'ativas';

  return (
    <div className="glass-card p-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <MultiSelectFilter
          label="Bloco"
          options={PIPELINE_BLOCKS.map(b => ({ value: b.key, label: b.name }))}
          selected={filters.blocks}
          onChange={blocks => onChange({ ...filters, blocks: blocks as BlockKey[] })}
          searchable={false}
        />
        <MultiSelectFilter
          label="Temperatura"
          options={Object.entries(TEMPERATURE_LABELS).map(([value, label]) => ({ value, label }))}
          selected={filters.temperature}
          onChange={temperature => onChange({ ...filters, temperature: temperature as IndicatorTemperature[] })}
          searchable={false}
        />
        <MultiSelectFilter
          label="Segmento"
          options={segments.map(s => ({ value: s, label: s }))}
          selected={filters.segments}
          onChange={values => onChange({ ...filters, segments: values })}
        />
        <DateRangeFilter
          label="Período"
          from={filters.dateFrom ? new Date(filters.dateFrom) : null}
          to={filters.dateTo ? new Date(filters.dateTo) : null}
          onChange={(from, to) => onChange({
            ...filters,
            dateFrom: from ? from.toISOString() : null,
            dateTo: to ? to.toISOString() : null,
          })}
        />
        <AtivoFilterSelect value={filters.ativo} onChange={ativo => onChange({ ...filters, ativo })} />
      </div>
      {hasActiveFilters && (
        <button
          type="button"
          onClick={() => onChange(EMPTY_FILTERS)}
          className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="w-3 h-3" />
          Limpar filtros
        </button>
      )}
    </div>
  );
}
