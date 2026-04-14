import { useEffect, useState } from 'react';
import { useBusinessCase } from '@/context/BusinessCaseContext';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { CurrencyInput } from '@/components/ui/currency-input';
import { PercentageInput } from '@/components/ui/percentage-input';
import { DecimalInput } from '@/components/ui/decimal-input';
import { apiGetEstimates } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

function ProjectCombobox({ value, onChange, options, disabled, placeholder }: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  disabled?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);

  if (disabled || options.length === 0) {
    return (
      <div className="bc-input bg-secondary/30 text-muted-foreground cursor-default text-xs">
        {placeholder}
      </div>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="bc-input flex items-center justify-between gap-1 text-left w-full">
          <span className={cn('truncate text-xs', value ? 'text-foreground' : 'text-muted-foreground')}>
            {value || placeholder}
          </span>
          <ChevronsUpDown className="w-3 h-3 text-muted-foreground shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="p-0 w-64" align="start">
        <Command>
          <CommandInput placeholder="Buscar projeto..." className="h-9 text-xs" />
          <CommandList>
            <CommandEmpty className="py-4 text-xs">Nenhum projeto encontrado.</CommandEmpty>
            <CommandGroup>
              {options.map(p => (
                <CommandItem key={p} value={p} onSelect={() => { onChange(p); setOpen(false); }}>
                  <Check className={cn('mr-2 h-3.5 w-3.5', value === p ? 'opacity-100' : 'opacity-0')} />
                  {p}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function PremissasTab() {
  const { premises, updatePremises, loadAutomationsFromEstimates } = useBusinessCase();
  const { user } = useAuth();
  const years = Array.from({ length: 7 }, (_, i) => i);
  const [clients, setClients] = useState<string[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [clientProjects, setClientProjects] = useState<string[]>([]);

  useEffect(() => {
    if (user?.email && !premises.responsibleName) {
      updatePremises({ responsibleName: user.email });
    }
  }, [user?.email]);

  useEffect(() => {
    apiGetEstimates()
      .then(rows => {
        const uniqueClients = [...new Set(rows.map((r: any) => r.cliente).filter(Boolean))] as string[];
        setClients(uniqueClients.sort());
      })
      .catch(() => setClients([]))
      .finally(() => setLoadingClients(false));
  }, []);

  const addConsulting = () => {
    const prev = premises.consultingProjects[premises.consultingProjects.length - 1];
    const nextInstallments = prev ? (prev.installments || 1) + 1 : 1;
    updatePremises({
      consultingProjects: [...premises.consultingProjects, {
        id: Math.random().toString(36).slice(2, 10),
        providerName: '', projectName: '', estimatedCost: 0, paymentEndDate: '', installments: nextInstallments,
      }],
    });
  };

  const updateConsulting = (id: string, field: string, value: any) => {
    updatePremises({
      consultingProjects: premises.consultingProjects.map(c => c.id === id ? { ...c, [field]: value } : c),
    });
  };

  const removeConsulting = (id: string) => {
    updatePremises({ consultingProjects: premises.consultingProjects.filter(c => c.id !== id) });
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="bc-card">
        <h3 className="bc-section-title">Informações Gerais</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Nome do Cliente</label>
            {loadingClients ? (
              <div className="bc-input text-muted-foreground">Carregando...</div>
            ) : clients.length === 0 ? (
              <div className="space-y-2">
                <input className="bc-input" value={premises.clientName}
                  onChange={e => updatePremises({ clientName: e.target.value })} placeholder="Nome do cliente" />
                <p className="text-xs text-amber-400">
                  Nenhum cliente encontrado. Realize o cálculo de viabilidade primeiro para que o cliente apareça aqui.
                </p>
              </div>
            ) : (
              <select
                className="bc-select"
                value={premises.clientName}
                onChange={e => {
                  const name = e.target.value;
                  updatePremises({ clientName: name });
                  if (name) {
                    apiGetEstimates()
                      .then(rows => {
                        const clientRows = rows.filter((r: any) => r.cliente === name);
                        loadAutomationsFromEstimates(clientRows);
                        const projects = [...new Set(clientRows.map((r: any) => r.nome).filter(Boolean))] as string[];
                        setClientProjects(projects.sort());
                      })
                      .catch(() => {});
                  } else {
                    loadAutomationsFromEstimates([]);
                    setClientProjects([]);
                  }
                }}
              >
                <option value="">Selecione o cliente...</option>
                {clients.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Responsável</label>
            <div className="bc-input bg-secondary/40 text-muted-foreground cursor-default select-none">
              {premises.responsibleName || user?.email || '—'}
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Mês / Ano de Início</label>
            <input
              className="bc-input"
              type="month"
              min={`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`}
              value={`${premises.startYear}-${String(premises.startMonth ?? 1).padStart(2, '0')}`}
              onChange={e => {
                const [y, m] = e.target.value.split('-');
                if (y && m) updatePremises({ startYear: parseInt(y), startMonth: parseInt(m) });
              }}
            />
          </div>
        </div>
      </div>

      <div className="bc-card">
        <h3 className="bc-section-title">Custo de Desligamento</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Custo Médio de Desligamento (R$)</label>
            <CurrencyInput value={premises.terminationCost} onChange={n => updatePremises({ terminationCost: n })} placeholder="0,00" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Demissão após redução de X FTE</label>
            <DecimalInput value={premises.terminationFteThreshold} onChange={n => updatePremises({ terminationFteThreshold: n })} placeholder="1" />
            <p className="text-xs text-muted-foreground mt-1">A cada X FTEs reduzidos, aplica-se o custo cheio de desligamento</p>
          </div>
        </div>
      </div>

      <div className="bc-card">
        <h3 className="bc-section-title">Meritocracia (%)</h3>
        <div className="overflow-x-auto">
          <table className="bc-table">
            <thead><tr>{years.map(i => <th key={i}>Ano {i + 1}</th>)}</tr></thead>
            <tbody><tr>{years.map(i => (
              <td key={i}>
                <PercentageInput value={premises.meritocracy[i]} onChange={v => {
                  const arr = [...premises.meritocracy]; arr[i] = v; updatePremises({ meritocracy: arr });
                }} placeholder="4,2" />
              </td>
            ))}</tr></tbody>
          </table>
        </div>
      </div>

      <div className="bc-card">
        <h3 className="bc-section-title">
          Projeção de Inflação
          <Popover>
            <PopoverTrigger asChild>
              <button className="ml-2 inline-flex h-6 items-center justify-center rounded-full px-2 text-xs text-muted-foreground hover:bg-muted">i</button>
            </PopoverTrigger>
            <PopoverContent className="w-80">
              <p className="text-sm">
                "Inflação de Salário" é usada para reajustes salariais (dissídio). "Inflação das Demais Despesas" aplica-se a custos operacionais. Insira percentuais (ex.: 4,2).
              </p>
            </PopoverContent>
          </Popover>
        </h3>
        <p className="text-xs text-muted-foreground mb-2">Inflação de Salário (Dissídio) - %</p>
        <div className="overflow-x-auto">
          <table className="bc-table">
            <thead><tr>{years.map(i => <th key={i}>Ano {i + 1}</th>)}</tr></thead>
            <tbody><tr>{years.map(i => (
              <td key={i}>
                <PercentageInput value={premises.salaryInflation[i]} onChange={v => {
                  const arr = [...premises.salaryInflation]; arr[i] = v; updatePremises({ salaryInflation: arr });
                }} placeholder="4,2" />
              </td>
            ))}</tr></tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground mb-2 mt-4">Inflação das Demais Despesas - %</p>
        <div className="overflow-x-auto">
          <table className="bc-table">
            <thead><tr>{years.map(i => <th key={i}>Ano {i + 1}</th>)}</tr></thead>
            <tbody><tr>{years.map(i => (
              <td key={i}>
                <PercentageInput value={premises.otherExpensesInflation[i]} onChange={v => {
                  const arr = [...premises.otherExpensesInflation]; arr[i] = v; updatePremises({ otherExpensesInflation: arr });
                }} placeholder="4,0" />
              </td>
            ))}</tr></tbody>
          </table>
        </div>
      </div>

      <div className="bc-card">
        <h3 className="bc-section-title">WACC</h3>
        <div className="max-w-xs">
          <label className="text-xs text-muted-foreground mb-1 block">WACC Brasil (%)</label>
          <PercentageInput value={premises.wacc} onChange={v => updatePremises({ wacc: v })} placeholder="15" className="bc-input" />
        </div>
      </div>

      <div className="bc-card">
        <h3 className="bc-section-title">Projeção de Crescimento do BackOffice (%)</h3>
        <div className="overflow-x-auto">
          <table className="bc-table">
            <thead><tr>{years.map(i => <th key={i}>Ano {i + 1}</th>)}</tr></thead>
            <tbody><tr>{years.map(i => (
              <td key={i}>
                <PercentageInput value={premises.backofficeGrowth[i]} onChange={v => {
                  const arr = [...premises.backofficeGrowth]; arr[i] = v; updatePremises({ backofficeGrowth: arr });
                }} placeholder="0" />
              </td>
            ))}</tr></tbody>
          </table>
        </div>
      </div>

      <div className="bc-card">
        <h3 className="bc-section-title">Imposto de Renda / CSLL</h3>
        <div className="max-w-xs">
          <label className="text-xs text-muted-foreground mb-1 block">Alíquota IR/CSLL Brasil (%)</label>
          <PercentageInput value={premises.taxRate} onChange={v => updatePremises({ taxRate: v })} placeholder="31" className="bc-input" />
        </div>
      </div>

      <div className="bc-card">
        <h3 className="bc-section-title">Custo de Consultoria</h3>
        <div className="overflow-x-auto">
          <table className="bc-table">
            <thead>
              <tr>
                <th>Prestador</th><th>Projeto</th><th>Custo Estimado (R$)</th>
                <th>Data Fim Pagamento</th><th>Parcelas</th><th></th>
              </tr>
            </thead>
            <tbody>
              {premises.consultingProjects.map(cp => (
                <tr key={cp.id}>
                  <td><input className="bc-input" value={cp.providerName} onChange={e => updateConsulting(cp.id, 'providerName', e.target.value)} placeholder="Empresa" /></td>
                  <td>
                    <ProjectCombobox
                      value={cp.projectName}
                      onChange={v => updateConsulting(cp.id, 'projectName', v)}
                      options={clientProjects}
                      disabled={!premises.clientName}
                      placeholder={premises.clientName ? 'Selecione ou busque...' : 'Selecione um cliente'}
                    />
                  </td>
                  <td><CurrencyInput value={cp.estimatedCost} onChange={n => updateConsulting(cp.id, 'estimatedCost', n)} placeholder="0,00" /></td>
                  <td><input className="bc-input w-36" type="month" value={cp.paymentEndDate} onChange={e => updateConsulting(cp.id, 'paymentEndDate', e.target.value)} /></td>
                  <td><input className="bc-input w-20" type="number" min="1" value={cp.installments || ''} onChange={e => updateConsulting(cp.id, 'installments', parseInt(e.target.value) || 1)} /></td>
                  <td><button onClick={() => removeConsulting(cp.id)} className="text-destructive hover:text-destructive/80 text-sm px-2">✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button onClick={addConsulting} className="mt-3 text-sm text-primary hover:text-primary/80 font-medium">
          + Adicionar Projeto de Consultoria
        </button>
      </div>
    </div>
  );
}
