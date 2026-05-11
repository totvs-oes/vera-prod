import { useBusinessCase } from '@/context/BusinessCaseContext';
import { useCalculations } from '@/hooks/useCalculations';
import { formatCurrency, formatNumber, formatPercent } from '@/utils/bc-formatters';
import { PercentageInput } from '@/components/ui/percentage-input';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

export function DashboardTab() {
  const { premises, automations, recurringCosts, perpetuityGrowth, setPerpetuityGrowth, isReadOnly } = useBusinessCase();
  const { annualSummaries, metrics, automationCalcs } = useCalculations(premises, automations, recurringCosts, perpetuityGrowth);

  const cfChartData = annualSummaries.map(a => ({
    name: `Ano ${a.yearIndex + 1}`,
    'FC Livre': a.freeCashFlow,
    'FC Acumulado': a.cumulativeCashFlow,
    'FC Descontado Acum.': a.cumulativeDiscountedCashFlow,
  }));

  const fteData = annualSummaries.map(a => ({
    name: `Ano ${a.yearIndex + 1}`,
    'FTE As-Is': a.totalFteAsIs,
    'FTE To-Be': a.totalFteToBe,
  }));

  const costBreakdown = [
    { name: 'Folha To-Be', value: metrics.totalPayrollToBe || 0, color: 'hsl(217, 91%, 60%)' },
    { name: 'OPEX TI', value: annualSummaries.reduce((s, a) => s + a.opexIT, 0), color: 'hsl(262, 80%, 50%)' },
    { name: 'Rescisório', value: metrics.totalTermination || 0, color: 'hsl(38, 92%, 50%)' },
    { name: 'Consultoria', value: metrics.totalConsulting || 0, color: 'hsl(0, 72%, 51%)' },
    { name: 'Impostos (TAX)', value: metrics.totalTax || 0, color: 'hsl(340, 82%, 52%)' },
  ].filter(d => d.value > 0);

  const valClass = (v: number) => v > 0 ? 'value-positive' : v < 0 ? 'value-negative' : '';

  const enabledAutomations = automations.filter(a => a.enabled !== false);
  const totalAutomations = enabledAutomations.length;
  const totalFteReduction = automationCalcs.reduce((s, a) => s + (a.fte - a.ftePostAutomation), 0);

  return (
    <div className="space-y-6">
      {/* Simulation field */}
      <div className="bc-card">
        <h3 className="bc-section-title">Parâmetros de Simulação</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Crescimento em Perpetuidade (%)</label>
            <PercentageInput
              value={perpetuityGrowth}
              onChange={v => setPerpetuityGrowth(v)}
              className="bc-input"
              placeholder="0"
              disabled={isReadOnly}
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">WACC (%)</label>
            <p className="text-sm font-medium mt-1">{formatPercent(premises.wacc)}</p>
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Alíquota IR/CSLL (%)</label>
            <p className="text-sm font-medium mt-1">{formatPercent(premises.taxRate)}</p>
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
        <div className="metric-card border-l-2 border-l-primary">
          <span className="metric-label">VPL Total</span>
          <span className={`metric-value ${valClass(metrics.npvTotal)}`}>{formatCurrency(metrics.npvTotal)}</span>
        </div>
        <div className="metric-card border-l-2 border-l-accent">
          <span className="metric-label">TIR Anual</span>
          <span className="metric-value">{metrics.irr !== null ? formatPercent(metrics.irr) : '---'}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Payback</span>
          <span className="metric-value text-lg">
            {metrics.paybackMonths ? `${metrics.paybackMonths}m / ${metrics.paybackYears?.toFixed(1)}a` : 'N/A'}
          </span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Exposição Máxima</span>
          <span className={`metric-value text-lg ${valClass(metrics.maxExposure)}`}>{formatCurrency(metrics.maxExposure)}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Redução FTE</span>
          <span className="metric-value text-lg value-positive">{formatNumber(totalFteReduction)}</span>
        </div>
      </div>

      {/* VPL breakdown */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'VPL 3 Anos', value: metrics.npv3 },
          { label: 'VPL 5 Anos', value: metrics.npv5 },
          { label: 'VPL 7 Anos', value: metrics.npv7 },
          { label: 'VPL Perpetuidade', value: metrics.npvPerpetuity },
          { label: 'VPL Total', value: metrics.npvTotal },
        ].map(m => (
          <div key={m.label} className="metric-card">
            <span className="metric-label">{m.label}</span>
            <span className={`text-sm font-bold ${valClass(m.value)}`}>{formatCurrency(m.value)}</span>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bc-card">
          <h4 className="text-sm font-semibold text-muted-foreground mb-3">Fluxo de Caixa</h4>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={cfChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 15%, 18%)" />
              <XAxis dataKey="name" tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 11 }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ background: 'hsl(222, 25%, 9%)', border: '1px solid hsl(220, 15%, 18%)', borderRadius: 6, fontSize: 12 }}
                formatter={(v: number) => formatCurrency(v)} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="FC Livre" fill="hsl(217, 91%, 60%)" radius={[2, 2, 0, 0]} />
              <Line type="monotone" dataKey="FC Acumulado" stroke="hsl(142, 71%, 45%)" strokeWidth={2} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bc-card">
          <h4 className="text-sm font-semibold text-muted-foreground mb-3">Comparativo FTE</h4>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={fteData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 15%, 18%)" />
              <XAxis dataKey="name" tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: 'hsl(222, 25%, 9%)', border: '1px solid hsl(220, 15%, 18%)', borderRadius: 6, fontSize: 12 }}
                formatter={(v: number) => formatNumber(v)} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="FTE As-Is" fill="hsl(0, 72%, 51%)" radius={[2, 2, 0, 0]} />
              <Bar dataKey="FTE To-Be" fill="hsl(142, 71%, 45%)" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bc-card">
          <h4 className="text-sm font-semibold text-muted-foreground mb-3">Fluxo de Caixa Descontado Acumulado</h4>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={cfChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 15%, 18%)" />
              <XAxis dataKey="name" tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 11 }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ background: 'hsl(222, 25%, 9%)', border: '1px solid hsl(220, 15%, 18%)', borderRadius: 6, fontSize: 12 }}
                formatter={(v: number) => formatCurrency(v)} />
              <Line type="monotone" dataKey="FC Descontado Acum." stroke="hsl(38, 92%, 50%)" strokeWidth={2} dot />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bc-card">
          <h4 className="text-sm font-semibold text-muted-foreground mb-3">Composição de Custos (redutores do FC)</h4>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={costBreakdown} dataKey="value" nameKey="name" cx="50%" cy="45%" outerRadius={80}>
                {costBreakdown.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip contentStyle={{ background: 'hsla(0, 0%, 100%, 1.00)', border: '1px solid hsl(220, 15%, 18%)', borderRadius: 6, fontSize: 12 }}
                formatter={(v: number) => formatCurrency(v)} />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 4 }} formatter={(value, entry: any) => `${value}: ${(entry.payload.percent * 100).toFixed(0)}%`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Summary table */}
      <div className="bc-card">
        <h4 className="text-sm font-semibold text-muted-foreground mb-3">Resumo de Custos (7 Anos)</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <span className="text-xs text-muted-foreground">Custo Evitado Total</span>
            <p className="text-lg font-bold value-positive">{formatCurrency(metrics.totalCostSavings)}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">OPEX Total</span>
            <p className="text-lg font-bold value-negative">{formatCurrency(-(metrics.totalOpex - metrics.totalConsulting))}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Custos Rescisórios</span>
            <p className="text-lg font-bold">{formatCurrency(metrics.totalTermination)}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">CAPEX - Consultoria</span>
            <p className="text-lg font-bold">{formatCurrency(metrics.totalConsulting)}</p>
          </div>
        </div>
      </div>

      {/* Sensitivity */}
      <div className="bc-card">
        <h4 className="text-sm font-semibold text-muted-foreground mb-3">Análise de Sensibilidade</h4>
        <div className="overflow-x-auto">
          <table className="bc-table">
            <thead>
              <tr>
                <th>Cenário</th><th>VPL 5 Anos</th><th>TIR</th><th>Payback (meses)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="text-xs font-medium">Otimista (+20%)</td>
                <td className="text-xs value-positive">{formatCurrency(metrics.npv5 * 1.2)}</td>
                <td className="text-xs">{metrics.irr ? formatPercent(metrics.irr * 1.15) : '---'}</td>
                <td className="text-xs">{metrics.paybackMonths ? Math.max(1, Math.round(metrics.paybackMonths * 0.8)) : 'N/A'}</td>
              </tr>
              <tr>
                <td className="text-xs font-medium">Esperado</td>
                <td className={`text-xs ${valClass(metrics.npv5)}`}>{formatCurrency(metrics.npv5)}</td>
                <td className="text-xs">{metrics.irr ? formatPercent(metrics.irr) : '---'}</td>
                <td className="text-xs">{metrics.paybackMonths || 'N/A'}</td>
              </tr>
              <tr>
                <td className="text-xs font-medium">Pessimista (-20%)</td>
                <td className={`text-xs ${valClass(metrics.npv5 * 0.8)}`}>{formatCurrency(metrics.npv5 * 0.8)}</td>
                <td className="text-xs">{metrics.irr ? formatPercent(metrics.irr * 0.85) : '---'}</td>
                <td className="text-xs">{metrics.paybackMonths ? Math.round(metrics.paybackMonths * 1.25) : 'N/A'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Automations summary */}
      <div className="bc-card">
        <h4 className="text-sm font-semibold text-muted-foreground mb-3">Resumo das Automações ({totalAutomations} ativas)</h4>
        <div className="overflow-x-auto">
          <table className="bc-table">
            <thead>
              <tr><th>Robô</th><th>Processo</th><th>FTE As-Is</th><th>FTE To-Be</th><th>Compressão</th><th>Economia Anual</th><th>Go Live</th></tr>
            </thead>
            <tbody>
              {automationCalcs.map(a => (
                <tr key={a.id}>
                  <td className="text-xs">{a.robotName}</td>
                  <td className="text-xs">{a.process}</td>
                  <td className="text-xs text-right">{formatNumber(a.fte)}</td>
                  <td className="text-xs text-right">{formatNumber(a.ftePostAutomation)}</td>
                  <td className="text-xs text-right">{formatPercent(a.automationCompression)}</td>
                  <td className="text-xs text-right value-positive">{formatCurrency(a.annualCostSavings)}</td>
                  <td className="text-xs">{a.goLiveDate || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
