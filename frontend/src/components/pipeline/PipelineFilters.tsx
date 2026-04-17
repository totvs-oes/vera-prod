import { Search, X } from 'lucide-react';
import { PipelineColumn } from '@/types/pipeline';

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

function Select({ value, onChange, placeholder, options }: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
    >
      <option value="">{placeholder}</option>
      {options.map(o => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

const MONTH_NAMES = [
  'Janeiro','Fevereiro','Março','Abril','Maio','Junho',
  'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro',
];

function buildSaleMonthOptions(): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = -2; i <= 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
    options.push({ value, label });
  }
  return options;
}

const SALE_MONTH_OPTIONS = buildSaleMonthOptions();

const EMPTY: FilterState = { search: '', columnId: '', temperature: '', priority: '', technology: '', responsible: '', saleMonth: '' };

export function PipelineFilters({ filters, onChange, columns, responsibles }: Props) {
  const update = (key: keyof FilterState) => (value: string) =>
    onChange({ ...filters, [key]: value });

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          placeholder="Buscar cliente..."
          value={filters.search}
          onChange={e => update('search')(e.target.value)}
          className="h-8 pl-8 pr-3 rounded-md border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring w-44"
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
        options={[
          { value: 'quente', label: 'Quente' },
          { value: 'morno', label: 'Morno' },
          { value: 'frio', label: 'Frio' },
        ]}
      />

      <Select
        value={filters.priority}
        onChange={update('priority')}
        placeholder="Prioridade"
        options={[
          { value: 'alta', label: 'Alta' },
          { value: 'media', label: 'Média' },
          { value: 'baixa', label: 'Baixa' },
        ]}
      />

      <Select
        value={filters.technology}
        onChange={update('technology')}
        placeholder="Tecnologia"
        options={[
          { value: 'RPA', label: 'RPA' },
          { value: 'IA', label: 'IA' }
        ]}
      />

      {responsibles.length > 0 && (
        <Select
          value={filters.responsible}
          onChange={update('responsible')}
          placeholder="Responsável"
          options={responsibles.map(r => ({ value: r, label: r }))}
        />
      )}

      <Select
        value={filters.saleMonth}
        onChange={update('saleMonth')}
        placeholder="Prev. de venda"
        options={SALE_MONTH_OPTIONS}
      />

      {hasFilters && (
        <button
          onClick={() => onChange(EMPTY)}
          className="flex items-center gap-1 h-8 px-2.5 rounded-md border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          Limpar
        </button>
      )}
    </div>
  );
}
