import React, { useMemo, useState } from 'react';
import { useBusinessCase } from '@/context/BusinessCaseContext';
import { useCalculations, calcAutomation } from '@/hooks/useCalculations';
import { formatCurrency, formatNumber } from '@/utils/bc-formatters';

export function FolhaPagamentosTab() {
  const { premises, automations, recurringCosts, perpetuityGrowth } = useBusinessCase();
  const { months } = useCalculations(premises, automations, recurringCosts, perpetuityGrowth);
  const [showMonthly, setShowMonthly] = useState(false);

  const enabledAutomations = useMemo(() => automations.filter(a => a.enabled !== false), [automations]);
  const automationCalcs = useMemo(() => enabledAutomations.map(calcAutomation), [enabledAutomations]);

  const processGroups = useMemo(() => {
    const groups: Record<string, Record<string, typeof automationCalcs>> = {};
    automationCalcs.forEach(a => {
      const macro = a.macroprocess || 'Sem Macroprocesso';
      const proc = a.process || 'Sem Processo';
      if (!groups[macro]) groups[macro] = {};
      if (!groups[macro][proc]) groups[macro][proc] = [];
      groups[macro][proc].push(a);
    });
    return groups;
  }, [automationCalcs]);

  const getFteForAutomation = (a: typeof automationCalcs[number]): { asIs: number; post: number } => {
    const timeInvested = (a.transactionVolume * a.avgTimePerTransaction) / 60;
    const monthlyCapacity = (a.dailyHours || 0) * (a.avgWorkDays || 0);
    const fte = monthlyCapacity > 0 ? Math.round((timeInvested / monthlyCapacity) * 1e6) / 1e6 : 0;
    const ftePost = Math.round(fte * (1 - (a.automationCompression || 0)) * 1e6) / 1e6;
    return { asIs: fte, post: ftePost };
  };

  const getFteForProcess = (processAutomations: typeof automationCalcs, monthDate: Date): number => {
    let totalFTE = 0;
    processAutomations.forEach(a => {
      const goLive = a.goLiveDate
        ? new Date(parseInt(a.goLiveDate.split('-')[0]), parseInt(a.goLiveDate.split('-')[1]) - 1, 1)
        : null;
      const { asIs, post } = getFteForAutomation(a);
      totalFTE += (!goLive || monthDate < goLive) ? asIs : post;
    });
    return Math.round(totalFTE * 1e6) / 1e6;
  };

  const getPayroll = (processAutomations: typeof automationCalcs, monthDate: Date): number => {
    const baselineActivityCost = processAutomations.reduce((s, a) => s + a.activityCost, 0);
    const baselineFte = processAutomations.reduce((s, a) => s + getFteForAutomation(a).asIs, 0);
    const currentFte = getFteForProcess(processAutomations, monthDate);
    if (baselineFte <= 0) return baselineActivityCost;
    return baselineActivityCost * (currentFte / baselineFte);
  };

  const getBaseline = (processAutomations: typeof automationCalcs): number => {
    return processAutomations.reduce((s, a) => s + a.activityCost, 0);
  };

  const years = Array.from({ length: 7 }, (_, i) => i);

  return (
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
              {Object.entries(processGroups).map(([macro, processes]) => (
                <React.Fragment key={macro}>
                  <tr className="bg-secondary/20">
                    <td className="sticky left-0 bg-secondary/20 z-10 font-bold text-xs text-primary">{macro}</td>
                    <td className="text-right text-xs font-bold">
                      {(() => {
                        const baselineCost = Object.values(processes).reduce((s, pa) => s + getBaseline(pa), 0);
                        const baselineFte = Object.values(processes).reduce((s, pa) => s + pa.reduce((s2, a) => s2 + getFteForAutomation(a).asIs, 0), 0);
                        return <div>{formatCurrency(baselineCost)}<div className="text-xs text-muted-foreground">{formatNumber(baselineFte, 3)} FTE</div></div>;
                      })()}
                    </td>
                    {years.map(y => {
                      const total = Object.values(processes).reduce((s, pa) => {
                        return s + Array.from({ length: 12 }, (_, m) => {
                          const monthInfo = months[y * 12 + m];
                          if (!monthInfo) return 0;
                          return getPayroll(pa, monthInfo.date);
                        }).reduce((s2, v) => s2 + v, 0);
                      }, 0);
                      return <td key={y} className="text-right text-xs font-bold">{formatCurrency(total)}</td>;
                    })}
                  </tr>
                  {Object.entries(processes).map(([proc, pa]) => (
                    <tr key={proc}>
                      <td className="sticky left-0 bg-card z-10 text-xs pl-6">{proc}</td>
                      <td className="text-right text-xs">{(() => {
                        const cost = getBaseline(pa);
                        const fte = pa.reduce((s, a) => s + getFteForAutomation(a).asIs, 0);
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
                </React.Fragment>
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
              {Object.entries(processGroups).map(([macro, processes]) => (
                <React.Fragment key={macro}>
                  <tr className="bg-secondary/20">
                    <td className="sticky left-0 bg-secondary/20 z-10 font-bold text-xs text-primary">{macro}</td>
                    <td className="text-right text-xs font-bold">
                      {formatCurrency(Object.values(processes).reduce((s, pa) => s + getBaseline(pa), 0))}
                    </td>
                    {months.map((m, i) => {
                      const total = Object.values(processes).reduce((s, pa) => s + getPayroll(pa, m.date), 0);
                      const totalFte = Object.values(processes).reduce((s, pa) => s + getFteForProcess(pa, m.date), 0);
                      return (
                        <td key={i} className="text-right text-xs font-bold whitespace-nowrap">
                          <div>{formatCurrency(total)}</div>
                          <div className="text-xs text-muted-foreground">{formatNumber(totalFte, 3)} FTE</div>
                        </td>
                      );
                    })}
                  </tr>
                  {Object.entries(processes).map(([proc, pa]) => (
                    <tr key={proc}>
                      <td className="sticky left-0 bg-card z-10 text-xs pl-6">{proc}</td>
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
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
