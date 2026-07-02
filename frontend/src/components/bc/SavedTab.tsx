import { useState, useMemo } from 'react';
import { Building2, User, Filter, Check, ChevronsUpDown, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useBusinessCase } from '@/context/BusinessCaseContext';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// ── Combobox filter (same pattern as SavedEstimatesTab) ──────────────────────

interface ComboboxFilterProps {
  icon: React.ElementType;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  allLabel?: string;
}

function ComboboxFilter({ icon: Icon, placeholder, value, onChange, options, allLabel = 'Todos' }: ComboboxFilterProps) {
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find(o => o.value === value)?.label ?? value;

  return (
    <div className="flex items-center gap-2 w-56">
      <Icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button className="flex h-8 w-full items-center justify-between rounded-md border border-border bg-muted px-3 text-xs text-left gap-1 focus:outline-none focus:ring-1 focus:ring-ring">
            <span className={value ? 'text-foreground truncate' : 'text-muted-foreground'}>
              {value ? selectedLabel : placeholder}
            </span>
            <ChevronsUpDown className="w-3 h-3 text-muted-foreground shrink-0" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="p-0 w-56" align="start">
          <Command>
            <CommandInput placeholder={`Buscar ${placeholder.toLowerCase()}...`} className="h-9 text-xs" />
            <CommandList>
              <CommandEmpty className="py-4 text-xs">Nenhum resultado.</CommandEmpty>
              <CommandGroup>
                <CommandItem value="__all__" onSelect={() => { onChange(''); setOpen(false); }}>
                  <Check className={cn('mr-2 h-3.5 w-3.5', !value ? 'opacity-100' : 'opacity-0')} />
                  {allLabel}
                </CommandItem>
                {options.map(o => (
                  <CommandItem key={o.value} value={o.value} onSelect={() => { onChange(o.value); setOpen(false); }}>
                    <Check className={cn('mr-2 h-3.5 w-3.5', value === o.value ? 'opacity-100' : 'opacity-0')} />
                    {o.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

interface SavedTabProps {
  onEdit?: () => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

export function SavedTab({ onEdit, canEdit = true, canDelete = true }: SavedTabProps) {
  const { savedCases, loadCase, deleteCase } = useBusinessCase();
  const [filterClient, setFilterClient] = useState('');
  const [filterResponsible, setFilterResponsible] = useState('');

  const clientOptions = useMemo(() =>
    [...new Set(savedCases.map(c => c.clientName).filter(Boolean))].sort().map(v => ({ value: v, label: v })),
    [savedCases]);

  const responsibleOptions = useMemo(() =>
    [...new Set(savedCases.map(c => c.responsibleName).filter(Boolean))].sort().map(v => ({ value: v, label: v })),
    [savedCases]);

  const hasFilters = filterClient || filterResponsible;

  const filtered = savedCases.filter(c => {
    if (filterClient && c.clientName !== filterClient) return false;
    if (filterResponsible && c.responsibleName !== filterResponsible) return false;
    return true;
  });

  return (
    <div className="space-y-4 max-w-5xl">
      <h3 className="bc-section-title">Business Cases Salvos</h3>

      <div className="bc-card">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Filtros</span>
          {hasFilters && (
            <Button variant="ghost" size="sm" className="text-xs h-6 ml-auto"
              onClick={() => { setFilterClient(''); setFilterResponsible(''); }}>
              Limpar
            </Button>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <ComboboxFilter
            icon={Building2}
            placeholder="Cliente"
            value={filterClient}
            onChange={setFilterClient}
            options={clientOptions}
            allLabel="Todos"
          />
          <ComboboxFilter
            icon={User}
            placeholder="Responsável"
            value={filterResponsible}
            onChange={setFilterResponsible}
            options={responsibleOptions}
            allLabel="Todos"
          />
        </div>
      </div>

      {savedCases.length === 0 ? (
        <div className="bc-card text-center text-muted-foreground py-12">
          <Save className="w-10 h-10 mx-auto mb-4 opacity-30" />
          Nenhum business case salvo ainda.
        </div>
      ) : filtered.length === 0 ? (
        <div className="bc-card text-center text-muted-foreground py-12">
          <Filter className="w-10 h-10 mx-auto mb-4 opacity-30" />
          Nenhum business case encontrado com os filtros aplicados.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(c => (
            <div key={c.id} className="bc-card flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">{c.clientName || 'Sem cliente'}</p>
                <p className="text-xs text-muted-foreground">
                  Responsável: {c.responsibleName} • {c.automations.length} automações •
                  Salvo em: {new Date(c.savedAt).toLocaleDateString('pt-BR')}
                </p>
              </div>
              <div className="flex gap-2">
                {canEdit && (
                  <button
                    onClick={async () => {
                      await loadCase(c);
                      toast.success(`Business case "${c.clientName}" carregado!`);
                      onEdit?.();
                    }}
                    className="bg-primary text-primary-foreground px-3 py-1.5 rounded text-sm hover:bg-primary/90">
                    Editar
                  </button>
                )}
                {canDelete && (
                  <button onClick={async () => { if (confirm('Deseja realmente excluir?')) await deleteCase(c.id); }}
                    className="bg-destructive text-destructive-foreground px-3 py-1.5 rounded text-sm hover:bg-destructive/90">
                    Excluir
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
