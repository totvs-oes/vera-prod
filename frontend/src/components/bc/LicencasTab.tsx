import { useBusinessCase } from '@/context/BusinessCaseContext';
import { CurrencyInput } from '@/components/ui/currency-input';
import { DecimalInput } from '@/components/ui/decimal-input';

export function LicencasTab() {
  const { recurringCosts, addRecurringCost, updateRecurringCost, removeRecurringCost } = useBusinessCase();

  return (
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
            {recurringCosts.map(rc => (
              <tr key={rc.id}>
                <td>
                  <input className="bc-input" value={rc.description}
                    onChange={e => updateRecurringCost(rc.id, { description: e.target.value })} placeholder="Descrição" />
                </td>
                <td>
                  <CurrencyInput value={rc.monthlyValue} onChange={n => updateRecurringCost(rc.id, { monthlyValue: n })} placeholder="0,00" />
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
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
