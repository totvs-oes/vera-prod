import { useBusinessCase } from '@/context/BusinessCaseContext';
import { useCalculations } from '@/hooks/useCalculations';
import { formatCurrency, formatNumber } from '@/utils/bc-formatters';
import { useState } from 'react';
import { VplMemoriaModal } from './VplMemoriaModal';

export function FluxoCaixaTab() {
  const { premises, automations, recurringCosts, perpetuityGrowth } = useBusinessCase();
  const { annualSummaries, monthlyData, metrics, automationCalcs } = useCalculations(premises, automations, recurringCosts, perpetuityGrowth);
  const [showMonthly, setShowMonthly] = useState(false);
  const [showMemoria, setShowMemoria] = useState(false);

  const valClass = (v: number) => v > 0 ? 'value-positive' : v < 0 ? 'value-negative' : '';

  return (
    <div className="space-y-6">
      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="metric-card">
          <span className="metric-label">VPL 3 Anos</span>
          <span className={`metric-value text-base ${valClass(metrics.npv3)}`}>{formatCurrency(metrics.npv3)}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">VPL 5 Anos</span>
          <span className={`metric-value text-base ${valClass(metrics.npv5)}`}>{formatCurrency(metrics.npv5)}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">VPL 7 Anos</span>
          <span className={`metric-value text-base ${valClass(metrics.npv7)}`}>{formatCurrency(metrics.npv7)}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">VPL Perpetuidade</span>
          <span className={`metric-value text-base ${valClass(metrics.npvPerpetuity)}`}>{formatCurrency(metrics.npvPerpetuity)}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">TIR Anual</span>
          <span className="metric-value text-base">{metrics.irr !== null ? `${(metrics.irr * 100).toFixed(1)}%` : '---'}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Payback</span>
          <span className="metric-value text-base">
            {metrics.paybackMonths ? `${metrics.paybackMonths} meses` : 'N/A'}
          </span>
        </div>
      </div>

      {/* Toggle + Memória de Cálculo */}
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={() => setShowMonthly(false)}
          className={`px-3 py-1.5 rounded text-sm font-medium ${!showMonthly ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
          Visão Anual
        </button>
        <button onClick={() => setShowMonthly(true)}
          className={`px-3 py-1.5 rounded text-sm font-medium ${showMonthly ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
          Visão Mensal
        </button>
        <button
          onClick={() => setShowMemoria(true)}
          className="ml-auto px-3 py-1.5 rounded text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
        >
          Memória de Cálculo
        </button>
      </div>

      <VplMemoriaModal
        open={showMemoria}
        onClose={() => setShowMemoria(false)}
        premises={premises}
        perpetuityGrowth={perpetuityGrowth}
        automationCalcs={automationCalcs}
        annualSummaries={annualSummaries}
        metrics={metrics}
      />

      {/* Annual View */}
      {!showMonthly && (
        <div className="bc-card overflow-x-auto">
          <table className="bc-table">
            <thead>
              <tr>
                <th className="sticky left-0 bg-secondary/50 z-10">Linha</th>
                {annualSummaries.map(a => <th key={a.yearIndex}>Ano {a.yearIndex + 1} ({a.year})</th>)}
              </tr>
            </thead>
            <tbody>
              {[
                { label: '(=) OPEX Recorrente AS IS', key: 'payrollAsIs' },
                { label: '(-) OPEX Recorrente TO BE', key: 'payrollToBe' },
                { label: '(=) Custo Evitado - Folha', key: 'costSavingsPayroll' },
                { label: 'Retrabalho Evitado', key: 'reworkSavings' },
                { label: '(=) Total Custo Evitado', key: 'totalCostSavings' },
                { label: '(-) OPEX TI', key: 'opexIT', negate: true },
                { label: '(-) Custo Rescisório', key: 'terminationCosts', negate: true },
                { label: '(-) Consultoria', key: 'consultingCosts', negate: true },
                { label: '(-) Total OPEX', key: 'totalOpex', negate: true },
                { label: '(=) Resultado Bruto', key: 'grossResult' },
                { label: '(-) TAX (imposto devido s/ resultado)', key: 'tax' },
                { label: '(=) Resultado Líquido', key: 'netResult' },
                { label: '(=) Fluxo de Caixa Livre', key: 'freeCashFlow' },
                { label: '(=) FC Acumulado', key: 'cumulativeCashFlow' },
                { label: '(=) FC Descontado', key: 'discountedCashFlow' },
                { label: '(=) FC Descontado Acum.', key: 'cumulativeDiscountedCashFlow' },
              ].map(row => (
                <tr key={row.key}>
                  <td className="sticky left-0 bg-card z-10 font-medium text-xs whitespace-nowrap">{row.label}</td>
                  {annualSummaries.map(a => {
                    const raw = (a as any)[row.key];
                    const value = row.negate ? -raw : raw;
                    return (
                      <td key={a.yearIndex} className={`text-right text-xs ${valClass(value)}`}>
                        {formatCurrency(value)}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <td className="sticky left-0 bg-card z-10 font-medium text-xs">FTE As-Is</td>
                {annualSummaries.map(a => <td key={a.yearIndex} className="text-right text-xs">{formatNumber(a.totalFteAsIs)}</td>)}
              </tr>
              <tr>
                <td className="sticky left-0 bg-card z-10 font-medium text-xs">FTE To-Be</td>
                {annualSummaries.map(a => <td key={a.yearIndex} className="text-right text-xs">{formatNumber(a.totalFteToBe)}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Monthly View */}
      {showMonthly && (
        <div className="bc-card overflow-x-auto max-h-[70vh]">
          <table className="bc-table">
            <thead>
              <tr>
                <th className="sticky left-0 bg-secondary/50 z-10">Linha</th>
                {monthlyData.map((d, i) => <th key={i} className="text-xs">{d.month.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {[
                { label: 'Folha As Is', fn: (d: any) => d.payrollAsIs },
                { label: 'Folha To Be', fn: (d: any) => d.payrollToBe },
                { label: 'Custo Evitado', fn: (d: any) => d.totalCostSavings },
                { label: 'OPEX TI', fn: (d: any) => -d.opexIT },
                { label: 'Rescisório', fn: (d: any) => -d.terminationCost },
                { label: 'Consultoria', fn: (d: any) => -d.consultingCost },
                { label: 'Resultado Bruto', fn: (d: any) => d.grossResult },
                { label: 'TAX', fn: (d: any) => d.tax },
                { label: 'FC Livre', fn: (d: any) => d.freeCashFlow },
                { label: 'FC Acumulado', fn: (d: any) => d.cumulativeCashFlow },
                { label: 'FC Descontado', fn: (d: any) => d.discountedCashFlow },
                { label: 'FC Desc. Acum.', fn: (d: any) => d.cumulativeDiscountedCashFlow },
              ].map(row => (
                <tr key={row.label}>
                  <td className="sticky left-0 bg-card z-10 font-medium text-xs whitespace-nowrap">{row.label}</td>
                  {monthlyData.map((d, i) => {
                    const v = row.fn(d);
                    return <td key={i} className={`text-right text-xs whitespace-nowrap ${valClass(v)}`}>{formatCurrency(v)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
