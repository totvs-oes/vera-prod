import { useMemo, useState } from 'react';
import { useBusinessCase } from '@/context/BusinessCaseContext';
import { useCalculations, calcAutomation } from '@/hooks/useCalculations';
import { formatCurrency, formatNumber } from '@/utils/bc-formatters';

export function FolhaPagamentosTab() {
  const { premises, automations, recurringCosts, perpetuityGrowth, isReadOnly } = useBusinessCase();
  const { months } = useCalculations(premises, automations, recurringCosts, perpetuityGrowth);
  const [showMonthly, setShowMonthly] = useState(false);

  const enabledAutomations = useMemo(() => automations.filter(a => a.enabled !== false), [automations]);
  const automationCalcs = useMemo(() => enabledAutomations.map(calcAutomation), [enabledAutomations]);

  const processGroups = useMemo(() => {
    const groups: Record<string, typeof automationCalcs> = {};
    automationCalcs.forEach(a => {
      const proc = a.process || 'Sem Processo';
      if (!groups[proc]) groups[proc] = [];
      groups[proc].push(a);
    });
    return groups;
  }, [automationCalcs]);

  const getFteForAutomation = (a: (typeof automationCalcs)[number], monthDate: Date): number => {
    const goLive = a.goLiveDate
      ? new Date(parseInt(a.goLiveDate.split('-')[0]), parseInt(a.goLiveDate.split('-')[1]) - 1, 1)
      : null;
    return (!goLive || monthDate < goLive) ? a.fte : a.ftePostAutomation;
  };

  const getFteForProcess = (processAutomations: typeof automationCalcs, monthDate: Date): number => {
    const total = processAutomations.reduce((s, a) => s + getFteForAutomation(a, monthDate), 0);
    return Math.round(total * 1e6) / 1e6;
  };

  const getPayroll = (processAutomations: typeof automationCalcs, monthDate: Date): number => {
    // Custo escopado por linha (não por ratio agregado do processo): activityCost * transactionVolume == totalMonthlyCost * FTE da linha
    return processAutomations.reduce((s, a) => {
      if (a.fte <= 0) return s;
      const fteRatio = getFteForAutomation(a, monthDate) / a.fte;
      return s + (a.activityCost * a.transactionVolume + a.reworkCost) * fteRatio;
    }, 0);
  };

  const getBaseline = (processAutomations: typeof automationCalcs): number =>
    processAutomations.reduce((s, a) => s + (a.activityCost * a.transactionVolume + a.reworkCost), 0);

  const years = Array.from({ length: 7 }, (_, i) => i);

  return (
    <fieldset disabled={isReadOnly} className="border-0 p-0 m-0 w-full disabled:opacity-60">
    <div className="space-y-4">
      <h3 className="bc-section-title">Folha de Pagamentos por Processo</h3>

      <div className="flex gap-2 mb-4">
        <button onClick={() => setShowMonthly(false)}
          className={`px-3 py-1.5 rounded text-sm font-medium ${!showMonthly ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
          Visão Anual
        </button>
        <button onClick={() => setShowMonthly(true)}
          className={`px-3 py-1.5 rounded text-sm font-medium ${showMonthly ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
          Visão Mensal
        </button>
      </div>

      {automationCalcs.length === 0 ? (
        <div className="bc-card text-center text-muted-foreground py-12">
          Adicione automações na aba Data Request para visualizar a folha de pagamentos.
        </div>
      ) : !showMonthly ? (
        <div className="bc-card overflow-x-auto">
          <table className="bc-table">
            <thead>
              <tr>
                <th className="sticky left-0 bg-secondary/50 z-10 min-w-[250px]">Processo</th>
                <th>Baseline</th>
                {years.map(y => <th key={y}>Ano {y + 1}</th>)}
              </tr>
            </thead>
            <tbody>
              {Object.entries(processGroups).map(([proc, pa]) => (
                <tr key={proc}>
                  <td className="sticky left-0 bg-card z-10 text-xs">{proc}</td>
                  <td className="text-right text-xs">{(() => {
                    const cost = getBaseline(pa);
                    const fte = pa.reduce((s, a) => s + a.fte, 0);
                    return <div>{formatCurrency(cost)}<div className="text-xs text-muted-foreground">{formatNumber(fte, 3)} FTE</div></div>;
                  })()}</td>
                  {years.map(y => {
                    const total = Array.from({ length: 12 }, (_, m) => {
                      const monthInfo = months[y * 12 + m];
                      if (!monthInfo) return 0;
                      return getPayroll(pa, monthInfo.date);
                    }).reduce((s, v) => s + v, 0);
                    return <td key={y} className="text-right text-xs">{formatCurrency(total)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bc-card overflow-x-auto max-h-[70vh]">
          <table className="bc-table">
            <thead>
              <tr>
                <th className="sticky left-0 bg-secondary/50 z-10 min-w-[250px]">Processo</th>
                <th>Baseline</th>
                {months.map((m, i) => <th key={i} className="text-xs whitespace-nowrap">{m.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {Object.entries(processGroups).map(([proc, pa]) => (
                <tr key={proc}>
                  <td className="sticky left-0 bg-card z-10 text-xs">{proc}</td>
                  <td className="text-right text-xs">{formatCurrency(getBaseline(pa))}</td>
                  {months.map((m, i) => {
                    const payroll = getPayroll(pa, m.date);
                    const fte = getFteForProcess(pa, m.date);
                    return (
                      <td key={i} className="text-right text-xs whitespace-nowrap">
                        <div>{formatCurrency(payroll)}</div>
                        <div className="text-xs text-muted-foreground">{formatNumber(fte, 3)} FTE</div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
    </fieldset>
  );
}
