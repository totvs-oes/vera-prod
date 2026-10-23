import { Label } from '@/components/ui/label';
import { Select as ShadcnSelect, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { CatalogField } from '@/types/analytics';
import type { AdvancedChartType } from './CatalogAdvancedChart';

const PARALLEL_MIN = 3;
const PARALLEL_MAX = 6;

// Seletor dos campos (medidas) dos gráficos avançados — compartilhado pelo explorador e pelo
// builder. Para tipos de slots fixos (bolha/slope/box plot) cada posição é um select; para
// coordenadas paralelas, chips de múltipla escolha (3 a 6).
export function AdvancedMeasurePicker({ chartType, measureFields, measures, onChange }: {
  chartType: AdvancedChartType;
  measureFields: CatalogField[];
  measures: string[];
  onChange: (m: string[]) => void;
}) {
  const setSlot = (i: number, key: string) => {
    const next = [...measures];
    next[i] = key;
    onChange(next);
  };

  if (chartType === 'parallel') {
    const atMax = measures.length >= PARALLEL_MAX;
    return (
      <div className="space-y-1.5">
        <Label className="text-xs">Eixos (de {PARALLEL_MIN} a {PARALLEL_MAX} campos)</Label>
        <div className="flex flex-wrap gap-1.5">
          {measureFields.map((f) => {
            const active = measures.includes(f.key);
            return (
              <button key={f.key} type="button" disabled={!active && atMax}
                onClick={() => onChange(active ? measures.filter((x) => x !== f.key) : (atMax ? measures : [...measures, f.key]))}
                className={cn('px-2.5 py-1 rounded-full border text-[11px] transition-colors',
                  active ? 'border-primary/60 bg-primary/5 text-foreground'
                    : atMax ? 'opacity-40 cursor-not-allowed border-border text-muted-foreground'
                    : 'border-border text-muted-foreground hover:border-primary/40')}>
                {f.label}
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-muted-foreground">{measures.length}/{PARALLEL_MAX} selecionados</p>
      </div>
    );
  }

  const slots: string[] = chartType === 'bubble' ? ['Eixo X', 'Eixo Y', 'Tamanho']
    : chartType === 'slope' ? ['Ponto A', 'Ponto B']
    : ['Campo']; // boxplot

  return (
    <div className="space-y-1.5">
      <Label className="text-xs">Campos do gráfico</Label>
      <div className={cn('grid gap-2', slots.length === 3 ? 'grid-cols-3' : slots.length === 2 ? 'grid-cols-2' : 'grid-cols-1')}>
        {slots.map((slotLabel, i) => (
          <div key={slotLabel} className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">{slotLabel}</Label>
            <ShadcnSelect value={measures[i] ?? undefined} onValueChange={(v) => setSlot(i, v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Campo" /></SelectTrigger>
              <SelectContent>
                {measureFields.map((f) => <SelectItem key={f.key} value={f.key}>{f.label}</SelectItem>)}
              </SelectContent>
            </ShadcnSelect>
          </div>
        ))}
      </div>
    </div>
  );
}
