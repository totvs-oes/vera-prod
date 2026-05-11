import React, { useMemo, useState } from 'react';
import { useBusinessCase } from '@/context/BusinessCaseContext';
import { useCalculations, calcAutomation } from '@/hooks/useCalculations';
import { formatCurrency } from '@/utils/bc-formatters';

function parseLocalDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
  if (parts.length < 2) return null;
  return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, 1);
}

export function OutrosCustosTab() {
  const { premises, automations, recurringCosts, perpetuityGrowth, isReadOnly } = useBusinessCase();
  const { months } = useCalculations(premises, automations, recurringCosts, perpetuityGrowth);
  const [showMonthly, setShowMonthly] = useState(false);

  const enabledAutomations = useMemo(() => automations.filter(a => a.enabled !== false), [automations]);
  const automationCalcs = useMemo(() => enabledAutomations.map(calcAutomation), [enabledAutomations]);

  const getOpexIT = (monthDate: Date): number => {
    let total = 0;
    recurringCosts.forEach(rc => {
      const start = parseLocalDate(rc.startDate);
      const end = parseLocalDate(rc.endDate);
      if (start && end && monthDate >= start && monthDate <= end) {
        total += rc.monthlyValue;
      }
    });
    return total;
  };

  const threshold = premises.terminationFteThreshold > 0 ? premises.terminationFteThreshold : 1;
  const terminationEvents = useMemo(() => {
    // Group by process: sum FTE reductions, use latest goLiveDate per process
    const byProcess: Record<string, { totalReduction: number; latestGoLive: string }> = {};
    automationCalcs.forEach(a => {
      if (!a.goLiveDate) return;
      const reduction = a.fte - a.ftePostAutomation;
      if (reduction <= 0) return;
      const proc = a.process || 'Sem Processo';
      if (!byProcess[proc]) {
        byProcess[proc] = { totalReduction: 0, latestGoLive: a.goLiveDate };
      }
      byProcess[proc].totalReduction += reduction;
      if (a.goLiveDate > byProcess[proc].latestGoLive) {
        byProcess[proc].latestGoLive = a.goLiveDate;
      }
    });

    const events: { monthKey: string; process: string; fteReduction: number; units: number; cost: number }[] = [];
    const t = threshold > 0 ? threshold : 1;
    Object.entries(byProcess).forEach(([proc, { totalReduction, latestGoLive }]) => {
      const units = Math.floor((totalReduction + 1e-9) / t);
      if (units > 0) {
        events.push({
          monthKey: latestGoLive,
          process: proc,
          fteReduction: totalReduction,
          units,
          cost: units * premises.terminationCost,
        });
      }
    });
    return events;
  }, [automationCalcs, premises.terminationCost, threshold]);

  const getTerminationCost = (monthDate: Date): number => {
    const key = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
    return terminationEvents
      .filter(e => e.monthKey === key)
      .reduce((s, e) => s + e.cost, 0);
  };

  const years = Array.from({ length: 7 }, (_, i) => i);

  return (
    <fieldset disabled={isReadOnly} className="border-0 p-0 m-0 w-full disabled:opacity-60">
    <div className="space-y-6">
      <h3 className="bc-section-title">Outros Custos</h3>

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

      {/* OPEX TI */}
      <div className="bc-card">
        <h4 className="text-sm font-semibold text-muted-foreground mb-3">OPEX de Tecnologia da Informação</h4>
        {!showMonthly ? (
          <div className="overflow-x-auto">
            <table className="bc-table">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-secondary/50 z-10 min-w-[200px]">Item</th>
                  {years.map(y => <th key={y}>Ano {y + 1}</th>)}
                </tr>
              </thead>
              <tbody>
                {recurringCosts.filter(rc => rc.description).map(rc => (
                  <tr key={rc.id}>
                    <td className="sticky left-0 bg-card z-10 text-xs">{rc.description}</td>
                    {years.map(y => {
                      const total = Array.from({ length: 12 }, (_, m) => {
                        const monthDate = months[y * 12 + m]?.date;
                        if (!monthDate) return 0;
                        const start = parseLocalDate(rc.startDate);
                        const end = parseLocalDate(rc.endDate);
                        if (!start || !end) return 0;
                        return monthDate >= start && monthDate <= end ? rc.monthlyValue : 0;
                      }).reduce((s, v) => s + v, 0);
                      return <td key={y} className="text-right text-xs">{formatCurrency(total)}</td>;
                    })}
                  </tr>
                ))}
                <tr className="border-t-2 border-primary font-bold">
                  <td className="sticky left-0 bg-card z-10 text-xs font-bold">Total OPEX TI</td>
                  {years.map(y => {
                    const total = Array.from({ length: 12 }, (_, m) =>
                      getOpexIT(months[y * 12 + m]?.date || new Date())
                    ).reduce((s, v) => s + v, 0);
                    return <td key={y} className="text-right text-xs font-bold">{formatCurrency(total)}</td>;
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[40vh]">
            <table className="bc-table">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-secondary/50 z-10 min-w-[200px]">Item</th>
                  {months.map((m, i) => <th key={i} className="text-xs whitespace-nowrap">{m.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {recurringCosts.filter(rc => rc.description).map(rc => (
                  <tr key={rc.id}>
                    <td className="sticky left-0 bg-card z-10 text-xs">{rc.description}</td>
                    {months.map((m, i) => {
                      const start = parseLocalDate(rc.startDate);
                      const end = parseLocalDate(rc.endDate);
                      if (!start || !end) return <td key={i} className="text-right text-xs">-</td>;
                      const val = m.date >= start && m.date <= end ? rc.monthlyValue : 0;
                      return <td key={i} className="text-right text-xs whitespace-nowrap">{formatCurrency(val)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Termination Costs */}
      <div className="bc-card">
        <h4 className="text-sm font-semibold text-muted-foreground mb-3">Custos Rescisórios</h4>
        <p className="text-xs text-muted-foreground mb-2">
          Custo de desligamento: {formatCurrency(premises.terminationCost)} | Threshold: a cada {threshold} FTE(s) reduzido(s)
        </p>
        {terminationEvents.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhum custo rescisório projetado.</p>
        ) : (
          <>
            <div className="mb-4 overflow-x-auto">
              <table className="bc-table">
                <thead>
                  <tr><th>Processo</th><th>Mês Go Live</th><th>Redução FTE</th><th>Unidades ({threshold} FTE)</th><th>Custo Rescisório</th></tr>
                </thead>
                <tbody>
                  {terminationEvents.map((e, i) => (
                    <tr key={i}>
                      <td className="text-xs">{e.process}</td>
                      <td className="text-xs">{e.monthKey}</td>
                      <td className="text-right text-xs">{e.fteReduction.toFixed(2)}</td>
                      <td className="text-right text-xs">{e.units}</td>
                      <td className="text-right text-xs value-negative">{formatCurrency(e.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!showMonthly ? (
              <div className="overflow-x-auto">
                <table className="bc-table">
                  <thead>
                    <tr>
                      <th className="sticky left-0 bg-secondary/50 z-10">Linha</th>
                      {years.map(y => <th key={y}>Ano {y + 1}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="sticky left-0 bg-card z-10 text-xs font-bold">Total Rescisório</td>
                      {years.map(y => {
                        const total = Array.from({ length: 12 }, (_, m) => {
                          const monthDate = months[y * 12 + m]?.date;
                          if (!monthDate) return 0;
                          return getTerminationCost(monthDate);
                        }).reduce((s, v) => s + v, 0);
                        return <td key={y} className="text-right text-xs font-bold value-negative">{formatCurrency(total)}</td>;
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[30vh]">
                <table className="bc-table">
                  <thead>
                    <tr>
                      <th className="sticky left-0 bg-secondary/50 z-10">Linha</th>
                      {months.map((m, i) => <th key={i} className="text-xs whitespace-nowrap">{m.label}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="sticky left-0 bg-card z-10 text-xs font-bold">Total Rescisório</td>
                      {months.map((m, i) => {
                        const val = getTerminationCost(m.date);
                        return <td key={i} className={`text-right text-xs whitespace-nowrap ${val > 0 ? 'value-negative' : ''}`}>
                          {formatCurrency(val)}
                        </td>;
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
    </fieldset>
  );
}
