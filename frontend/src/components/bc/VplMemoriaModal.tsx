import { type ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { type Premises, type AnnualSummary, type AutomationCalc } from '@/types/businessCase';
import { formatCurrency, formatNumber, formatPercent } from '@/utils/bc-formatters';

interface Props {
  open: boolean;
  onClose: () => void;
  premises: Premises;
  perpetuityGrowth: number;
  automationCalcs: AutomationCalc[];
  annualSummaries: AnnualSummary[];
  metrics: {
    npv3: number;
    npv5: number;
    npv7: number;
    npvPerpetuity: number;
    irr: number | null;
    paybackMonths: number | null;
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h4 className="text-sm font-semibold text-primary border-b border-border pb-1">{title}</h4>
      {children}
    </div>
  );
}

function Row({ label, value, formula }: { label: string; value?: string; formula?: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 text-xs">
      <span className="text-muted-foreground min-w-[220px] shrink-0">{label}</span>
      <span className="flex flex-col gap-0.5">
        {formula && <span className="font-mono text-amber-400/90">{formula}</span>}
        {value && <span className="font-semibold text-foreground">{value}</span>}
      </span>
    </div>
  );
}

export function VplMemoriaModal({ open, onClose, premises, perpetuityGrowth, automationCalcs, annualSummaries, metrics }: Props) {
  const waccMensal = (Math.pow(1 + premises.wacc, 1 / 12) - 1);
  const gMensal = perpetuityGrowth !== 0 ? Math.pow(1 + perpetuityGrowth, 1 / 12) - 1 : 0;
  const ano1 = annualSummaries[0];

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Memória de Cálculo — VPL</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 text-sm mt-2">

          {/* ── 1. Premissas ── */}
          <Section title="1. Premissas Utilizadas">
            <Row label="WACC (anual)" formula={`${formatPercent(premises.wacc)}`} />
            <Row label="WACC (mensal)" formula={`(1 + WACC)^(1/12) - 1`} value={`${(waccMensal * 100).toFixed(4)}% a.m.`} />
            <Row label="Alíquota IR/CSLL" formula={`${formatPercent(premises.taxRate)}`} />
            <Row label="Crescimento Perpetuidade (g anual)" formula={`${(perpetuityGrowth * 100).toFixed(2)}%`} />
            <Row label="Crescimento Perpetuidade (g mensal)" formula={`(1 + g)^(1/12) - 1`} value={`${(gMensal * 100).toFixed(4)}% a.m.`} />
            <Row label="Custo de Desligamento (por evento)" formula={formatCurrency(premises.terminationCost)} />
            <Row label="Threshold de Demissão (FTE)" formula={`${premises.terminationFteThreshold} FTE`} />
          </Section>

          {/* ── 2. Custo Evitado por Automação ── */}
          <Section title="2. Custo Evitado — por Automação">
            <Row label="Custo Médio Envolvidos" formula="Custo Total Mensal ÷ Qtd. Colaboradores" />
            <Row label="FTE As-Is" formula="(Vol. Transações × Tempo Médio/60) ÷ (Horas Diárias × Divisor Frequência)" />
            <Row label="FTE To-Be" formula="FTE As-Is × (1 − % Automação)" />
            <Row label="Retrabalho Evitado" formula="Taxa Erro Humano × Custo Total Mensal" />
            <Row label="Retorno Mensal (Custo Evitado)" formula="(Custo Médio × % Automação × FTE As-Is) + Retrabalho Evitado" />
            {automationCalcs.length > 0 && (
              <div className="mt-2 overflow-x-auto">
                <table className="bc-table text-xs w-full">
                  <thead>
                    <tr>
                      <th>Automação</th>
                      <th className="text-right">FTE As-Is</th>
                      <th className="text-right">FTE To-Be</th>
                      <th className="text-right">% Automação</th>
                      <th className="text-right">Retrabalho</th>
                      <th className="text-right">Retorno Mensal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {automationCalcs.map(a => (
                      <tr key={a.id}>
                        <td className="text-xs">{a.robotName || '—'}</td>
                        <td className="text-right">{formatNumber(a.fte, 3)}</td>
                        <td className="text-right">{formatNumber(a.ftePostAutomation, 3)}</td>
                        <td className="text-right">{(a.automationCompression * 100).toFixed(1)}%</td>
                        <td className="text-right">{formatCurrency(a.reworkCost)}</td>
                        <td className="text-right value-positive">{formatCurrency(a.costSavings)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          {/* ── 3. Fluxo de Caixa Mensal ── */}
          <Section title="3. Fluxo de Caixa Mensal (fórmulas)">
            <Row label="OPEX As-Is (folha)" formula="Custo Total Mensal × Inf. Salarial × Meritocracia × Cresc. Backoffice" />
            <Row label="OPEX To-Be (folha)" formula="Custo Total Mensal × (FTE To-Be ÷ FTE As-Is) × Inf. Salarial × Meritocracia" />
            <Row label="Custo Evitado — Folha" formula="OPEX As-Is − OPEX To-Be" />
            <Row label="Retrabalho Evitado" formula="Σ reworkCost (automações com Go-Live ≤ mês atual)" />
            <Row label="Total Custo Evitado" formula="Custo Evitado Folha + Retrabalho Evitado" />
            <Row label="OPEX TI (licenças)" formula="Σ (Valor Mensal × Qtd. × Inf. Outras Despesas)" />
            <Row label="Custo Rescisório" formula="floor(ΔFte ÷ Threshold) × Custo Desligamento  [no mês do Go-Live]" />
            <Row label="Consultoria" formula="Parcela = Custo Total ÷ Qtd. Parcelas  [nas N últimas parcelas antes da data fim]" />
            <Row label="Total OPEX" formula="OPEX TI + Rescisório + Consultoria" />
            <Row label="Resultado Bruto" formula="Total Custo Evitado − Total OPEX" />
            <Row label="TAX" formula="se Resultado Bruto > 0: −Resultado Bruto × Alíquota IR; senão: 0" />
            <Row label="Fluxo de Caixa Livre" formula="Resultado Bruto + TAX" />
          </Section>

          {/* ── 4. Fator de Desconto ── */}
          <Section title="4. Fator de Desconto (WACC — convenção meio período)">
            <Row
              label="Fator[mês i]"
              formula="1 ÷ (1 + WACC_anual)^((i + 0,5) ÷ 12)"
            />
            <Row label="FC Descontado[i]" formula="FC Livre[i] × Fator[i]" />
            <div className="bg-secondary/30 rounded p-2 text-xs text-muted-foreground">
              A convenção de meio período assume que os fluxos ocorrem no meio de cada mês (i + 0,5), suavizando o desconto.
            </div>
          </Section>

          {/* ── 5. VPL ── */}
          <Section title="5. Valor Presente Líquido (VPL)">
            <Row label="VPL N Anos" formula="Σ FC Descontado[mês 1 … N×12]" />
            <Row label="Valor Terminal" formula="(FC Livre[mês 84] × (1 + g_mensal)) ÷ (WACC_mensal − g_mensal)  — base não descontada" />
            <Row label="VPL Perpetuidade" formula="Fator[84] × Valor Terminal" />
            <Row label="VPL Total" formula="VPL 7 Anos + VPL Perpetuidade" />
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'VPL 3 Anos', value: metrics.npv3 },
                { label: 'VPL 5 Anos', value: metrics.npv5 },
                { label: 'VPL 7 Anos', value: metrics.npv7 },
                { label: 'VPL Perpetuidade', value: metrics.npvPerpetuity },
              ].map(m => (
                <div key={m.label} className="bg-secondary/30 rounded p-2">
                  <p className="text-xs text-muted-foreground">{m.label}</p>
                  <p className={`text-sm font-semibold ${m.value > 0 ? 'value-positive' : m.value < 0 ? 'value-negative' : ''}`}>
                    {formatCurrency(m.value)}
                  </p>
                </div>
              ))}
            </div>
          </Section>

          {/* ── 6. Resumo Ano 1 ── */}
          {ano1 && (
            <Section title={`6. Resumo Consolidado — Ano 1 (${ano1.year})`}>
              <div className="overflow-x-auto">
                <table className="bc-table text-xs w-full">
                  <tbody>
                    {[
                      { label: 'OPEX As-Is (Folha)', v: ano1.payrollAsIs },
                      { label: 'OPEX To-Be (Folha)', v: ano1.payrollToBe },
                      { label: 'Custo Evitado — Folha', v: ano1.costSavingsPayroll },
                      { label: 'Retrabalho Evitado', v: ano1.reworkSavings },
                      { label: 'Total Custo Evitado', v: ano1.totalCostSavings, bold: true },
                      { label: 'OPEX TI', v: -ano1.opexIT },
                      { label: 'Custo Rescisório', v: -ano1.terminationCosts },
                      { label: 'Consultoria', v: -ano1.consultingCosts },
                      { label: 'Total OPEX', v: -ano1.totalOpex, bold: true },
                      { label: 'Resultado Bruto', v: ano1.grossResult, bold: true },
                      { label: 'TAX', v: ano1.tax },
                      { label: 'Fluxo de Caixa Livre', v: ano1.freeCashFlow, bold: true },
                      { label: 'FC Descontado (Ano 1)', v: ano1.discountedCashFlow },
                      { label: 'FC Descontado Acumulado', v: ano1.cumulativeDiscountedCashFlow },
                    ].map(r => (
                      <tr key={r.label}>
                        <td className={r.bold ? 'font-semibold' : ''}>{r.label}</td>
                        <td className={`text-right ${r.v > 0 ? 'value-positive' : r.v < 0 ? 'value-negative' : ''} ${r.bold ? 'font-semibold' : ''}`}>
                          {formatCurrency(r.v)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          {/* ── 7. TIR e Payback ── */}
          <Section title="7. TIR e Payback">
            <Row label="TIR (Taxa Interna de Retorno)" formula="Taxa r tal que Σ FC_n ÷ (1+r)^n = 0, n = 0…7, com FC_0 = −(OPEX TI Inicial + Consultoria + Custo Rescisório) e FC_1 = Fluxo de Caixa Livre do Ano 1 + |FC_0|  [Newton-Raphson]" value={metrics.irr !== null ? `${(metrics.irr * 100).toFixed(2)}% a.a.` : 'Não convergiu'} />
            <Row label="Payback" formula="Primeiro mês em que FC Acumulado > 0" value={metrics.paybackMonths ? `${metrics.paybackMonths} meses` : 'N/A'} />
          </Section>

        </div>
      </DialogContent>
    </Dialog>
  );
}
