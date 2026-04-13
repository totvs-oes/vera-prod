import React, { useMemo, useState } from 'react';
import { useBusinessCase } from '@/context/BusinessCaseContext';
import { useCalculations, calcAutomation } from '@/hooks/useCalculations';
import { formatNumber } from '@/utils/bc-formatters';

export function EstruturaOrgTab() {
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

  const getFTE = (processAutomations: typeof automationCalcs, monthDate: Date): number => {
    let totalFTE = 0;
    processAutomations.forEach(a => {
      const goLive = a.goLiveDate ? new Date(a.goLiveDate + '-01') : null;
      const timeInvested = (a.transactionVolume * a.avgTimePerTransaction) / 60;
      const monthlyCapacity = (a.dailyHours || 0) * (a.avgWorkDays || 0);
      const fte = monthlyCapacity > 0 ? timeInvested / monthlyCapacity : 0;
      const ftePost = fte * (1 - (a.automationCompression || 0));
      if (!goLive || monthDate < goLive) {
        totalFTE += fte;
      } else {
        totalFTE += ftePost;
      }
    });
    return totalFTE;
  };

  const getBaseline = (processAutomations: typeof automationCalcs): number => {
    return processAutomations.reduce((s, a) => {
      const timeInvested = (a.transactionVolume * a.avgTimePerTransaction) / 60;
      const monthlyCapacity = (a.dailyHours || 0) * (a.avgWorkDays || 0);
      const fte = monthlyCapacity > 0 ? timeInvested / monthlyCapacity : 0;
      return s + fte;
    }, 0);
  };

  const years = Array.from({ length: 7 }, (_, i) => i);

  return (
    <div className="space-y-4">
      <h3 className="bc-section-title">Estrutura Organizacional - FTE por Processo</h3>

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
          Adicione automações na aba Data Request para visualizar a estrutura organizacional.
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
              {Object.entries(processGroups).map(([macro, processes]) => {
                const macroBaseline = Object.values(processes).reduce((s, pa) => s + getBaseline(pa), 0);
                return (
                  <React.Fragment key={macro}>
                    <tr className="bg-secondary/20">
                      <td className="sticky left-0 bg-secondary/20 z-10 font-bold text-xs text-primary">{macro}</td>
                      <td className="text-right text-xs font-bold">{formatNumber(macroBaseline, 3)}</td>
                      {years.map(y => {
                        const midYearMonth = months[y * 12 + 6]?.date || new Date();
                        const total = Object.values(processes).reduce((s, pa) => s + getFTE(pa, midYearMonth), 0);
                        return <td key={y} className="text-right text-xs font-bold">{formatNumber(total, 3)}</td>;
                      })}
                    </tr>
                    {Object.entries(processes).map(([proc, pa]) => (
                      <tr key={proc}>
                        <td className="sticky left-0 bg-card z-10 text-xs pl-6">{proc}</td>
                        <td className="text-right text-xs">{formatNumber(getBaseline(pa), 3)}</td>
                        {years.map(y => {
                          const midYearMonth = months[y * 12 + 6]?.date || new Date();
                          return <td key={y} className="text-right text-xs">{formatNumber(getFTE(pa, midYearMonth), 3)}</td>;
                        })}
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
              <tr className="border-t-2 border-primary">
                <td className="sticky left-0 bg-card z-10 font-bold text-xs">TOTAL</td>
                <td className="text-right text-xs font-bold">{formatNumber(automationCalcs.reduce((s, a) => s + a.fte, 0), 3)}</td>
                {years.map(y => {
                  const midYearMonth = months[y * 12 + 6]?.date || new Date();
                  const total = automationCalcs.reduce((s, a) => {
                    const goLive = a.goLiveDate ? new Date(a.goLiveDate + '-01') : null;
                    return s + (!goLive || midYearMonth < goLive ? a.fte : a.ftePostAutomation);
                  }, 0);
                  return <td key={y} className="text-right text-xs font-bold">{formatNumber(total, 3)}</td>;
                })}
              </tr>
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
                      {formatNumber(Object.values(processes).reduce((s, pa) => s + getBaseline(pa), 0))}
                    </td>
                    {months.map((m, i) => {
                      const total = Object.values(processes).reduce((s, pa) => s + getFTE(pa, m.date), 0);
                      return <td key={i} className="text-right text-xs font-bold">{formatNumber(total, 3)}</td>;
                    })}
                  </tr>
                  {Object.entries(processes).map(([proc, pa]) => (
                    <tr key={proc}>
                      <td className="sticky left-0 bg-card z-10 text-xs pl-6">{proc}</td>
                      <td className="text-right text-xs">{formatNumber(getBaseline(pa), 3)}</td>
                      {months.map((m, i) => (
                        <td key={i} className="text-right text-xs">{formatNumber(getFTE(pa, m.date), 3)}</td>
                      ))}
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
