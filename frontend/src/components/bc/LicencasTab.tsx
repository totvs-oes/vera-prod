import { useRef } from 'react';
import { useBusinessCase } from '@/context/BusinessCaseContext';
import { CurrencyInput } from '@/components/ui/currency-input';
import { DecimalInput } from '@/components/ui/decimal-input';
import { ToastAction } from '@/components/ui/toast';
import { toast } from '@/hooks/use-toast';

export function LicencasTab() {
  const { recurringCosts, addRecurringCost, updateRecurringCost, removeRecurringCost, isReadOnly } = useBusinessCase();

  // Track the last value that prompted a replication offer to avoid repeated toasts
  const lastPromptedValue = useRef<number | null>(null);

  const licenseRows = recurringCosts.slice(0, 7);
  const firstLicenseId = licenseRows[0]?.id;

  const handleFirstLicenseValueChange = (newValue: number) => {
    updateRecurringCost(firstLicenseId, { monthlyValue: newValue });
  };

  const handleFirstLicenseBlur = (value: number) => {
    if (value === 0 || licenseRows.length <= 1) return;
    if (lastPromptedValue.current === value) return;
    lastPromptedValue.current = value;

    toast({
      title: 'Replicar valor?',
      description: `Deseja aplicar R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} aos demais anos de licenciamento?`,
      action: (
        <ToastAction
          altText="Replicar para os anos seguintes"
          onClick={() => {
            licenseRows.slice(1).forEach(rc => updateRecurringCost(rc.id, { monthlyValue: value }));
          }}
        >
          Sim, replicar
        </ToastAction>
      ),
    });
  };

  return (
    <fieldset disabled={isReadOnly} className="border-0 p-0 m-0 w-full disabled:opacity-60">
    <div className="space-y-4 max-w-5xl">
      <div className="flex justify-between items-center">
        <h3 className="bc-section-title">Licenças e Custos Recorrentes</h3>
        <button onClick={addRecurringCost}
          className="bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:bg-primary/90">
          + Adicionar Custo
        </button>
      </div>

      <div className="bc-card overflow-x-auto">
        <table className="bc-table">
          <thead>
            <tr>
              <th>Descrição do Custo</th>
              <th>Custo Mensal (R$)</th>
              <th>Quantidade</th>
              <th>Data Início</th>
              <th>Data Fim</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {recurringCosts.map(rc => {
              const isFirstLicense = rc.id === firstLicenseId;
              return (
                <tr key={rc.id}>
                  <td>
                    <input
                      className="bc-input"
                      value={rc.description}
                      onChange={e => updateRecurringCost(rc.id, { description: e.target.value })}
                      placeholder="Descrição do custo"
                    />
                  </td>
                  <td>
                    {isFirstLicense ? (
                      <CurrencyInput
                        value={rc.monthlyValue}
                        onChange={handleFirstLicenseValueChange}
                        onBlur={() => handleFirstLicenseBlur(rc.monthlyValue)}
                        placeholder="0,00"
                      />
                    ) : (
                      <CurrencyInput
                        value={rc.monthlyValue}
                        onChange={n => updateRecurringCost(rc.id, { monthlyValue: n })}
                        placeholder="0,00"
                      />
                    )}
                  </td>
                  <td>
                    <DecimalInput value={rc.quantity ?? 1} onChange={n => updateRecurringCost(rc.id, { quantity: n })}
                      placeholder="1" maxFractionDigits={0} className="bc-input w-20" />
                  </td>
                  <td>
                    <input className="bc-input w-36" type="month" value={rc.startDate}
                      onChange={e => updateRecurringCost(rc.id, { startDate: e.target.value })} />
                  </td>
                  <td>
                    <input className="bc-input w-36" type="month" value={rc.endDate}
                      onChange={e => updateRecurringCost(rc.id, { endDate: e.target.value })} />
                  </td>
                  <td>
                    <button onClick={() => removeRecurringCost(rc.id)}
                      className="text-destructive hover:text-destructive/80 text-sm px-2">✕</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
    </fieldset>
  );
}
