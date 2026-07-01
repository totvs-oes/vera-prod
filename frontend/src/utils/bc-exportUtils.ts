import * as XLSX from 'xlsx';
import { type Premises, type Automation, type RecurringCost, type AnnualSummary } from '@/types/businessCase';
import { calcAutomation } from '@/hooks/useCalculations';

export function exportToXLSX(
  premises: Premises,
  automations: Automation[],
  recurringCosts: RecurringCost[],
  annualSummaries: AnnualSummary[],
  metrics: any,
) {
  const wb = XLSX.utils.book_new();

  const premData = [
    ['PREMISSAS DO PROJETO'],
    ['Cliente', premises.clientName],
    ['Responsável', premises.responsibleName],
    ['Ano Início', premises.startYear],
    ['Custo Desligamento', premises.terminationCost],
    ['WACC', premises.wacc],
    ['Alíquota IR/CSLL', premises.taxRate],
    [],
    ['Meritocracia', ...premises.meritocracy.map((v, i) => `Ano ${i + 1}: ${(v * 100).toFixed(1)}%`)],
    ['Inflação Salário', ...premises.salaryInflation.map((v, i) => `Ano ${i + 1}: ${(v * 100).toFixed(1)}%`)],
    ['Inflação Despesas', ...premises.otherExpensesInflation.map((v, i) => `Ano ${i + 1}: ${(v * 100).toFixed(1)}%`)],
    ['Crescimento BackOffice', ...premises.backofficeGrowth.map((v, i) => `Ano ${i + 1}: ${(v * 100).toFixed(1)}%`)],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(premData), 'Premissas');

  const autoCalcs = automations.map(calcAutomation);
  const drHeaders = ['ID', 'Macroprocesso', 'Processo', 'Robô', 'Frequência', 'Volume', 'Tempo/Trans(min)',
    'Colaboradores', 'Custo Mensal Área', 'Erros(%)', 'FTE', 'FTE Pós', 'Custo Evitado', 'Economia Anual', 'Go Live', 'Compressão(%)'];
  const drData = autoCalcs.map((a, i) => [
    i + 1, a.macroprocess, a.process, a.robotName, a.frequency, a.transactionVolume,
    a.avgTimePerTransaction, a.employeeCount, a.totalMonthlyCost, a.humanErrorRate * 100,
    a.fte, a.ftePostAutomation, a.costSavings, a.annualCostSavings, a.goLiveDate, a.automationCompression * 100,
  ]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([drHeaders, ...drData]), 'Data Request');

  const licHeaders = ['Descrição', 'Valor Mensal', 'Qtd', 'Data Início', 'Data Fim'];
  const licData = recurringCosts.map(r => [r.description, r.monthlyValue, r.quantity, r.startDate, r.endDate]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([licHeaders, ...licData]), 'Licenças');

  const fcHeaders = ['Linha', ...annualSummaries.map(a => `Ano ${a.yearIndex + 1}`)];
  const fcRows = [
    ['Folha As Is', ...annualSummaries.map(a => a.payrollAsIs)],
    ['Folha To Be', ...annualSummaries.map(a => a.payrollToBe)],
    ['Custo Evitado', ...annualSummaries.map(a => a.totalCostSavings)],
    ['OPEX TI', ...annualSummaries.map(a => -a.opexIT)],
    ['Rescisório', ...annualSummaries.map(a => -a.terminationCosts)],
    ['Consultoria', ...annualSummaries.map(a => -a.consultingCosts)],
    ['Total OPEX', ...annualSummaries.map(a => -a.totalOpex)],
    ['Resultado Bruto', ...annualSummaries.map(a => a.grossResult)],
    ['TAX', ...annualSummaries.map(a => a.tax)],
    ['Resultado Líquido', ...annualSummaries.map(a => a.netResult)],
    ['FC Livre', ...annualSummaries.map(a => a.freeCashFlow)],
    ['FC Acumulado', ...annualSummaries.map(a => a.cumulativeCashFlow)],
    ['FC Descontado', ...annualSummaries.map(a => a.discountedCashFlow)],
    ['FC Desc. Acum.', ...annualSummaries.map(a => a.cumulativeDiscountedCashFlow)],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([fcHeaders, ...fcRows]), 'Fluxo de Caixa');

  const indData = [
    ['INDICADORES FINANCEIROS'],
    ['VPL 3 Anos', metrics.npv3],
    ['VPL 5 Anos', metrics.npv5],
    ['VPL 7 Anos', metrics.npv7],
    ['VPL Perpetuidade', metrics.npvPerpetuity],
    ['VPL Total', metrics.npvTotal],
    ['TIR Anual', metrics.irr],
    ['Payback (meses)', metrics.paybackMonths || 'N/A'],
    ['Payback (anos)', metrics.paybackYears?.toFixed(2) || 'N/A'],
    ['Exposição Máxima', metrics.maxExposure],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(indData), 'Indicadores');

  XLSX.writeFile(wb, `BusinessCase_${premises.clientName || 'export'}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
