import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useBusinessCase } from '@/context/BusinessCaseContext';
import { useCalculations } from '@/hooks/useCalculations';
import { formatCurrency, formatNumber, formatPercent } from '@/utils/bc-formatters';
import { cn } from '@/lib/utils';

// ── Layout helpers ────────────────────────────────────────────────────────────

function Section({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bc-card overflow-hidden p-0">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 w-full px-4 py-3 text-left bg-muted/20 hover:bg-muted/40 transition-colors border-b border-border"
      >
        <span className="text-sm font-semibold text-foreground flex-1">{title}</span>
        <ChevronDown className={cn('w-4 h-4 text-muted-foreground transition-transform', !open && '-rotate-90')} />
      </button>
      {open && <div className="p-4 space-y-3">{children}</div>}
    </div>
  );
}

function Row({ label, formula, value, highlight }: { label: string; formula?: string; value?: string; highlight?: boolean }) {
  return (
    <div className={cn('flex flex-col sm:flex-row sm:items-start gap-1 text-xs py-1 border-b border-border/40 last:border-0', highlight && 'bg-primary/5 -mx-4 px-4')}>
      <span className="text-muted-foreground min-w-[240px] shrink-0">{label}</span>
      <span className="flex flex-col gap-0.5">
        {formula && <span className="font-mono text-amber-400/90">{formula}</span>}
        {value && <span className={cn('font-semibold', highlight ? 'text-primary' : 'text-foreground')}>{value}</span>}
      </span>
    </div>
  );
}

function DataTable({ headers, rows }: {
  headers: string[];
  rows: (string | ReactNode)[][];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-border bg-muted/10">
            {headers.map((h, i) => (
              <th key={i} className={cn('px-3 py-2 font-semibold text-muted-foreground', i > 0 && 'text-right')}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {rows.map((row, ri) => (
            <tr key={ri} className="hover:bg-muted/20 transition-colors">
              {row.map((cell, ci) => (
                <td key={ci} className={cn('px-3 py-1.5', ci > 0 && 'text-right font-mono')}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Frequency divisor label ───────────────────────────────────────────────────

function freqDivisorLabel(freq: string, avgWorkDays: number): string {
  switch (freq) {
    case 'Diário':         return `1 (Diário)`;
    case 'Semanal':        return `5 (Semanal)`;
    case 'Quinzenal':      return `10 (Quinzenal)`;
    case 'Mensal':         return `${avgWorkDays} (Mensal = dias úteis)`;
    case 'Quadrimestral':  return `${avgWorkDays * 4} (Quadrimestral = dias×4)`;
    case 'Anual':          return `${avgWorkDays * 12} (Anual = dias×12)`;
    default:               return String(avgWorkDays);
  }
}

function freqDivisorVal(freq: string, avgWorkDays: number): number {
  switch (freq) {
    case 'Diário':         return 1;
    case 'Semanal':        return 5;
    case 'Quinzenal':      return 10;
    case 'Mensal':         return avgWorkDays;
    case 'Quadrimestral':  return avgWorkDays * 4;
    case 'Anual':          return avgWorkDays * 12;
    default:               return avgWorkDays;
  }
}

// ── Main component ────────────────────────────────────────────────────────────

export function MemoriaTab() {
  const { premises, automations, recurringCosts, perpetuityGrowth } = useBusinessCase();
  const { automationCalcs, annualSummaries, metrics, monthlyData } = useCalculations(
    premises, automations, recurringCosts, perpetuityGrowth,
  );

  const waccMensal = Math.pow(1 + premises.wacc, 1 / 12) - 1;
  const gMensal = perpetuityGrowth !== 0 ? Math.pow(1 + perpetuityGrowth, 1 / 12) - 1 : 0;
  const ano1 = annualSummaries[0];

  return (
    <div className="space-y-4">

      {/* ── 1. Premissas ── */}
      <Section title="1. Premissas Utilizadas">
        <Row label="WACC (anual)" value={formatPercent(premises.wacc)} />
        <Row label="WACC (mensal)" formula="(1 + WACC_anual)^(1/12) − 1" value={`${(waccMensal * 100).toFixed(4)}% a.m.`} />
        <Row label="Alíquota IR/CSLL" value={formatPercent(premises.taxRate)} />
        <Row label="Crescimento em Perpetuidade (g anual)" value={`${(perpetuityGrowth * 100).toFixed(2)}%`} />
        <Row label="Crescimento em Perpetuidade (g mensal)" formula="(1 + g)^(1/12) − 1" value={`${(gMensal * 100).toFixed(4)}% a.m.`} />
        <Row label="Custo de Desligamento (por evento)" value={formatCurrency(premises.terminationCost)} />
        <Row label="Threshold de Demissão (FTE)" value={`${premises.terminationFteThreshold} FTE`} />
        <Row label="Ano/Mês de início" value={`${premises.startYear}/${String(premises.startMonth ?? 1).padStart(2, '0')}`} />
        {premises.salaryInflation.length > 0 && (
          <Row label="Inflação Salarial por Ano" value={premises.salaryInflation.map((v, i) => `Ano ${i + 1}: ${(v * 100).toFixed(1)}%`).join(' | ')} />
        )}
        {premises.backofficeGrowth.length > 0 && (
          <Row label="Crescimento Backoffice por Ano" value={premises.backofficeGrowth.map((v, i) => `Ano ${i + 1}: ${(v * 100).toFixed(1)}%`).join(' | ')} />
        )}
      </Section>

      {/* ── 2. Cálculo por Automação ── */}
      <Section title="2. Cálculo Detalhado por Automação">
        {automationCalcs.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhuma automação habilitada.</p>
        ) : automationCalcs.map(a => {
          const divisorVal = freqDivisorVal(a.frequency, a.avgWorkDays);
          const divisorLbl = freqDivisorLabel(a.frequency, a.avgWorkDays);
          const fteMonthlyCapacity = a.dailyHours * divisorVal;
          return (
            <div key={a.id} className="space-y-2 border border-border rounded-lg overflow-hidden">
              <div className="bg-muted/30 px-4 py-2 flex items-center gap-2">
                <span className="text-xs font-semibold text-foreground">{a.robotName || 'Sem nome'}</span>
                {a.process && <span className="text-xs text-muted-foreground">— {a.process}</span>}
              </div>
              <div className="px-4 pb-3 space-y-1">
                {/* Inputs */}
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-1 mb-1">Dados de Entrada</p>
                <Row label="Volume de Transações (mensal)" value={formatNumber(a.transactionVolume, 0)} />
                <Row label="Tempo Médio por Transação" value={`${formatNumber(a.avgTimePerTransaction, 1)} min`} />
                <Row label="Qtd. Colaboradores" value={formatNumber(a.employeeCount, 0)} />
                <Row label="Custo Total Mensal" value={formatCurrency(a.totalMonthlyCost)} />
                <Row label="Taxa de Erro Humano" value={formatPercent(a.humanErrorRate)} />
                <Row label="Carga Horária Diária" value={`${a.dailyHours}h`} />
                <Row label="Média de Dias de Trabalho" value={`${a.avgWorkDays} dias`} />
                <Row label="Frequência" value={a.frequency} />
                <Row label="% Compressão da Automação" value={formatPercent(a.automationCompression)} />
                <Row label="Data de Go-Live" value={a.goLiveDate || '—'} />

                {/* Calculations */}
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-3 mb-1">Cálculos Intermediários</p>
                <Row
                  label="Horas Investidas"
                  formula={`(${formatNumber(a.transactionVolume, 0)} transações × ${formatNumber(a.avgTimePerTransaction, 1)} min) / 60`}
                  value={`${formatNumber(a.timeInvested, 4)}h`}
                />
                <Row
                  label="Custo Médio por Colaborador"
                  formula={`${formatCurrency(a.totalMonthlyCost)} / ${formatNumber(a.employeeCount, 0)} colab.`}
                  value={formatCurrency(a.avgCostPerEmployee)}
                />
                <Row
                  label="Divisor de Frequência"
                  formula={`Frequência "${a.frequency}" → ${divisorLbl}`}
                  value={String(divisorVal)}
                />
                <Row
                  label="Capacidade Mensal (horas)"
                  formula={`${a.dailyHours}h/dia × ${divisorVal} (divisor)`}
                  value={`${formatNumber(fteMonthlyCapacity, 2)}h`}
                />
                <Row
                  label="FTE As-Is (investido na atividade)"
                  formula={`${formatNumber(a.timeInvested, 4)}h / ${formatNumber(fteMonthlyCapacity, 2)}h`}
                  value={formatNumber(a.fte, 6)}
                  highlight
                />
                <Row
                  label="Custo da Atividade (por transação)"
                  formula={`(${formatCurrency(a.totalMonthlyCost)} × ${formatNumber(a.fte, 4)} FTE) / ${formatNumber(a.transactionVolume, 0)} transações`}
                  value={formatCurrency(a.activityCost)}
                  highlight
                />
                <Row
                  label="Custo de Retrabalho"
                  formula={`${formatPercent(a.humanErrorRate)} × ${formatCurrency(a.totalMonthlyCost)} × ${formatNumber(a.fte, 4)} FTE`}
                  value={formatCurrency(a.reworkCost)}
                />
                <Row
                  label="FTE To-Be (pós-automação)"
                  formula={`${formatNumber(a.fte, 4)} × (1 − ${formatPercent(a.automationCompression)})`}
                  value={formatNumber(a.ftePostAutomation, 6)}
                  highlight
                />
                <Row
                  label="Economia Mensal (Custo Evitado)"
                  formula={`(Custo Total Mensal × FTE × % Compressão) + Retrabalho = (${formatCurrency(a.totalMonthlyCost)} × ${formatNumber(a.fte, 4)} × ${formatPercent(a.automationCompression)}) + ${formatCurrency(a.reworkCost)}`}
                  value={formatCurrency(a.costSavings)}
                  highlight
                />
                <Row
                  label="Economia Anual"
                  formula={`${formatCurrency(a.costSavings)} × 12`}
                  value={formatCurrency(a.annualCostSavings)}
                />
              </div>
            </div>
          );
        })}
      </Section>

      {/* ── 3. Fórmulas do Fluxo de Caixa ── */}
      <Section title="3. Fluxo de Caixa Mensal — Fórmulas">
        <Row label="OPEX As-Is (folha)" formula="Σ Custo Total Mensal × Inf. Salarial Aplicada × Fator Meritocracia × Cresc. Backoffice" />
        <Row label="OPEX To-Be (folha)" formula="Σ Custo Total Mensal × (FTE To-Be ÷ FTE As-Is) × Inf. Salarial Aplicada × Fator Meritocracia" />
        <Row label="Custo Evitado — Folha" formula="OPEX As-Is − OPEX To-Be" />
        <Row label="Retrabalho Evitado" formula="Σ reworkCost de automações com Go-Live ≤ mês atual" />
        <Row label="Total Custo Evitado" formula="Custo Evitado Folha + Retrabalho Evitado" highlight />
        <Row label="OPEX TI (licenças)" formula="Σ (Valor Mensal × Qtd. × Inflação Outras Despesas)" />
        <Row label="Custo Rescisório" formula="floor(ΔFte ÷ Threshold) × Custo Desligamento — aplicado no mês do último Go-Live do processo" />
        <Row label="Consultoria" formula="Parcela = Custo Total ÷ Qtd. Parcelas — distribuída nas N últimas parcelas antes da data fim" />
        <Row label="Total OPEX" formula="OPEX TI + Rescisório + Consultoria" />
        <Row label="Resultado Bruto" formula="Total Custo Evitado − Total OPEX" />
        <Row label="TAX" formula="se Resultado Bruto > 0: −Resultado Bruto × Alíquota IR; senão: 0" />
        <Row label="Fluxo de Caixa Livre" formula="Resultado Bruto + TAX" highlight />
      </Section>

      {/* ── 4. Desconto e VPL ── */}
      <Section title="4. Desconto (WACC) e VPL">
        <Row
          label="Fator de Desconto [mês i]"
          formula="1 ÷ (1 + WACC_anual)^((i + 0,5) ÷ 12)  — convenção de meio período"
        />
        <Row label="FC Descontado [mês i]" formula="FC Livre[i] × Fator[i]" />
        <Row label="VPL N anos" formula="Σ FC Descontado[mês 1 … N×12]" />
        <Row
          label="Valor Terminal"
          formula="(FC Livre[mês 84] × (1 + g_mensal)) ÷ (WACC_mensal − g_mensal)  — base não descontada, para não descontar o mês 84 duas vezes"
        />
        <Row label="VPL Perpetuidade" formula="Fator[mês 84] × Valor Terminal" />
        <Row label="VPL Total" formula="VPL 7 Anos + VPL Perpetuidade" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-2">
          {[
            { label: 'VPL 3 Anos', value: metrics.npv3 },
            { label: 'VPL 5 Anos', value: metrics.npv5 },
            { label: 'VPL 7 Anos', value: metrics.npv7 },
            { label: 'VPL Perpetuidade', value: metrics.npvPerpetuity },
          ].map(m => (
            <div key={m.label} className="bg-secondary/30 rounded p-2">
              <p className="text-xs text-muted-foreground">{m.label}</p>
              <p className={cn('text-sm font-semibold', m.value > 0 ? 'value-positive' : m.value < 0 ? 'value-negative' : '')}>
                {formatCurrency(m.value)}
              </p>
            </div>
          ))}
        </div>
        <Row
          label="TIR"
          formula="Taxa r tal que Σ FC_n ÷ (1+r)^n = 0, n = 0…7, com FC_0 = −(OPEX TI Inicial + Consultoria + Custo Rescisório) e FC_1 = Fluxo de Caixa Livre do Ano 1 + |FC_0|  [Newton-Raphson]"
          value={metrics.irr !== null ? `${(metrics.irr * 100).toFixed(2)}% a.a.` : 'Não convergiu'}
          highlight
        />
        <Row
          label="Payback"
          formula="Primeiro mês em que FC Acumulado > 0"
          value={metrics.paybackMonths ? `${metrics.paybackMonths} meses (${(metrics.paybackMonths / 12).toFixed(1)} anos)` : 'N/A'}
          highlight
        />
        <Row
          label="Máxima Exposição de Caixa"
          formula="Menor valor do FC Descontado Acumulado ao longo dos 7 anos"
          value={formatCurrency(metrics.maxExposure)}
        />
      </Section>

      {/* ── 5. Resumo por Ano ── */}
      <Section title="5. Resumo Consolidado por Ano">
        {annualSummaries.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhum dado disponível.</p>
        ) : (
          <DataTable
            headers={['Linha', ...annualSummaries.map(a => `Ano ${a.yearIndex + 1} (${a.year})`)]}
            rows={[
              ['OPEX As-Is (Folha)',        ...annualSummaries.map(a => formatCurrency(a.payrollAsIs))],
              ['OPEX To-Be (Folha)',         ...annualSummaries.map(a => formatCurrency(a.payrollToBe))],
              ['Custo Evitado — Folha',      ...annualSummaries.map(a => formatCurrency(a.costSavingsPayroll))],
              ['Retrabalho Evitado',         ...annualSummaries.map(a => formatCurrency(a.reworkSavings))],
              ['Total Custo Evitado ✓',      ...annualSummaries.map(a => formatCurrency(a.totalCostSavings))],
              ['OPEX TI',                    ...annualSummaries.map(a => formatCurrency(-a.opexIT))],
              ['Custo Rescisório',           ...annualSummaries.map(a => formatCurrency(-a.terminationCosts))],
              ['Consultoria',               ...annualSummaries.map(a => formatCurrency(-a.consultingCosts))],
              ['Total OPEX ✗',              ...annualSummaries.map(a => formatCurrency(-a.totalOpex))],
              ['Resultado Bruto',           ...annualSummaries.map(a => formatCurrency(a.grossResult))],
              ['TAX',                       ...annualSummaries.map(a => formatCurrency(a.tax))],
              ['Fluxo de Caixa Livre ✓',    ...annualSummaries.map(a => formatCurrency(a.freeCashFlow))],
              ['FC Descontado',             ...annualSummaries.map(a => formatCurrency(a.discountedCashFlow))],
              ['FC Descontado Acumulado',   ...annualSummaries.map(a => formatCurrency(a.cumulativeDiscountedCashFlow))],
              ['FTE As-Is',                 ...annualSummaries.map(a => formatNumber(a.totalFteAsIs, 3))],
              ['FTE To-Be',                 ...annualSummaries.map(a => formatNumber(a.totalFteToBe, 3))],
            ]}
          />
        )}
      </Section>

      {/* ── 6. Primeiros 12 meses ── */}
      <Section title="6. Detalhe Mensal — Ano 1" defaultOpen={false}>
        {monthlyData.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhum dado disponível.</p>
        ) : (
          <DataTable
            headers={['Mês', 'OPEX As-Is', 'OPEX To-Be', 'Custo Evitado', 'Total OPEX', 'FC Livre', 'FC Descontado', 'FC Desc. Acum.']}
            rows={monthlyData.slice(0, 12).map(d => [
              d.month.label,
              formatCurrency(d.payrollAsIs),
              formatCurrency(d.payrollToBe),
              formatCurrency(d.totalCostSavings),
              formatCurrency(-d.totalOpex),
              formatCurrency(d.freeCashFlow),
              formatCurrency(d.discountedCashFlow),
              formatCurrency(d.cumulativeDiscountedCashFlow),
            ])}
          />
        )}
      </Section>

    </div>
  );
}
