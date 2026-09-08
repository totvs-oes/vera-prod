import { Select as ShadcnSelect, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { AtivoFilter, ATIVO_FILTER_OPTIONS, ATIVO_FILTER_LABELS } from '@/types/customIndicator';

interface Props {
  value: AtivoFilter;
  onChange: (value: AtivoFilter) => void;
}

// Filtro "Ativo/Inativo" das estimativas — só faz sentido pra fonte "Estimativas financeiras",
// mas fica sempre visível junto dos outros filtros (mesmo padrão de Bloco/Temperatura, que
// também só afetam quem usa aquela fonte).
export function AtivoFilterSelect({ value, onChange }: Props) {
  return (
    <ShadcnSelect value={value} onValueChange={v => onChange(v as AtivoFilter)}>
      <SelectTrigger className="h-9 w-full gap-2 text-sm">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground shrink-0">Ativo</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ATIVO_FILTER_OPTIONS.map(opt => (
          <SelectItem key={opt} value={opt}>{ATIVO_FILTER_LABELS[opt]}</SelectItem>
        ))}
      </SelectContent>
    </ShadcnSelect>
  );
}
