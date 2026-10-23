import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select as ShadcnSelect, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CatalogField, FilterSpec, FilterOp, OP_LABELS, opsForType } from '@/types/analytics';

// Editor de filtros campo/operador/valor dirigido pelo catálogo. Compartilhado entre o builder
// de indicadores e o Explorador de Dados. Só manda chaves do catálogo + valores — o servidor
// resolve em SQL (whitelist).
export function AnalyticsFilterEditor({ fields, filters, onChange }: {
  fields: CatalogField[];
  filters: FilterSpec[];
  onChange: (f: FilterSpec[]) => void;
}) {
  const addFilter = () => {
    const first = fields[0];
    if (!first) return;
    onChange([...filters, { field: first.key, op: opsForType(first.type)[0], value: null }]);
  };
  const update = (i: number, patch: Partial<FilterSpec>) => {
    onChange(filters.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  };
  const remove = (i: number) => onChange(filters.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs">Filtros (opcionais)</Label>
        <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs" disabled={fields.length === 0} onClick={addFilter}>
          <Plus className="w-3.5 h-3.5" /> Adicionar
        </Button>
      </div>
      {filters.length === 0 && <p className="text-[10px] text-muted-foreground">Sem filtros — considera todos os registros da fonte.</p>}
      {filters.map((f, i) => {
        const field = fields.find((x) => x.key === f.field);
        const ops = field ? opsForType(field.type) : [];
        return (
          <div key={i} className="rounded-md border border-border p-2 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <ShadcnSelect value={f.field} onValueChange={(v) => {
                const nf = fields.find((x) => x.key === v)!;
                update(i, { field: v, op: opsForType(nf.type)[0], value: null });
              }}>
                <SelectTrigger className="h-8 text-xs flex-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {fields.map((x) => <SelectItem key={x.key} value={x.key}>{x.label}</SelectItem>)}
                </SelectContent>
              </ShadcnSelect>
              <ShadcnSelect value={f.op} onValueChange={(v) => update(i, { op: v as FilterOp, value: null })}>
                <SelectTrigger className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ops.map((op) => <SelectItem key={op} value={op}>{OP_LABELS[op]}</SelectItem>)}
                </SelectContent>
              </ShadcnSelect>
              <button type="button" onClick={() => remove(i)} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            {field && <FilterValueInput field={field} op={f.op} value={f.value} onChange={(value) => update(i, { value })} />}
          </div>
        );
      })}
    </div>
  );
}

function FilterValueInput({ field, op, value, onChange }: {
  field: CatalogField;
  op: FilterOp;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (op === 'is_null' || op === 'not_null') return null;

  const isEnum = field.type === 'enum' || field.type === 'boolean';
  const isMulti = op === 'in' || op === 'nin';

  if (isEnum && field.enumValues) {
    if (isMulti) {
      const arr = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div className="flex flex-wrap gap-1.5">
          {field.enumValues.map((e) => {
            const active = arr.includes(e.value);
            return (
              <button key={e.value} type="button"
                onClick={() => onChange(active ? arr.filter((x) => x !== e.value) : [...arr, e.value])}
                className={cn('px-2 py-0.5 rounded-full border text-[11px] transition-colors',
                  active ? 'border-primary/60 bg-primary/5 text-foreground' : 'border-border text-muted-foreground hover:border-primary/40')}>
                {e.label}
              </button>
            );
          })}
        </div>
      );
    }
    return (
      <ShadcnSelect value={typeof value === 'string' ? value : undefined} onValueChange={onChange}>
        <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Valor" /></SelectTrigger>
        <SelectContent>
          {field.enumValues.map((e) => <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>)}
        </SelectContent>
      </ShadcnSelect>
    );
  }

  const inputType = field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text';
  const parse = (raw: string): unknown => (field.type === 'number' ? (raw === '' ? null : Number(raw)) : raw);

  if (op === 'between') {
    const arr = Array.isArray(value) ? (value as unknown[]) : [null, null];
    return (
      <div className="grid grid-cols-2 gap-1.5">
        <Input type={inputType} className="h-8 text-xs" placeholder="de" value={arr[0] == null ? '' : String(arr[0])} onChange={(e) => onChange([parse(e.target.value), arr[1]])} />
        <Input type={inputType} className="h-8 text-xs" placeholder="até" value={arr[1] == null ? '' : String(arr[1])} onChange={(e) => onChange([arr[0], parse(e.target.value)])} />
      </div>
    );
  }

  if (isMulti) {
    const arr = Array.isArray(value) ? (value as unknown[]) : [];
    return (
      <Input className="h-8 text-xs" placeholder="valores separados por vírgula" value={arr.join(', ')}
        onChange={(e) => onChange(e.target.value.split(',').map((s) => parse(s.trim())).filter((v) => v !== null && v !== ''))} />
    );
  }

  return (
    <Input type={inputType} className="h-8 text-xs" placeholder="Valor"
      value={value == null ? '' : String(value)} onChange={(e) => onChange(parse(e.target.value))} />
  );
}
