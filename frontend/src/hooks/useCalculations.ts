import { useMemo } from 'react';
import { type Premises, type Automation, type AutomationCalc, type RecurringCost, type AnnualSummary, type MonthInfo } from '@/types/businessCase';

export function generateMonths(startYear: number, startMonth = 1, years = 7): MonthInfo[] {
  const months: MonthInfo[] = [];
  const labels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const totalMonths = years * 12;
  for (let i = 0; i < totalMonths; i++) {
    const absMonth = (startMonth - 1) + i;
    const year = startYear + Math.floor(absMonth / 12);
    const m = absMonth % 12;
    const y = Math.floor(i / 12);
    months.push({
      year,
      month: m,
      yearIndex: y,
      monthIndex: i,
      label: `${labels[m]}/${year.toString().slice(2)}`,
      date: new Date(year, m, 1),
    });
  }
  return months;
}

// Mirrors getFteDivisor from rpa-calculator: normalises FTE denominator per frequency
function getFreqDivisor(frequency: string, avgWorkDays: number): number {
  switch (frequency) {
    case 'Diário':        return 1;
    case 'Semanal':       return 5;
    case 'Quinzenal':     return 10;
    case 'Mensal':        return avgWorkDays;
    case 'Quadrimestral': return avgWorkDays * 4;
    case 'Anual':         return avgWorkDays * 12;
    default:              return avgWorkDays;
  }
}

export function calcAutomation(a: Automation): AutomationCalc {
  const avgCostPerEmployee = a.employeeCount > 0 ? a.totalMonthlyCost / a.employeeCount : 0;
  const timeInvested = (a.transactionVolume * a.avgTimePerTransaction) / 60;
  const freqDivisor = getFreqDivisor(a.frequency, a.avgWorkDays);
  const monthlyCapacity = a.dailyHours * freqDivisor;
  const fte = monthlyCapacity > 0 ? Math.round((timeInvested / monthlyCapacity) * 1e6) / 1e6 : 0;
  // AD: Custo da Atividade = (Custo Total Mensal * FTE Investido) / Volume de Transações
  const activityCost = a.transactionVolume > 0 ? (a.totalMonthlyCost * fte) / a.transactionVolume : 0;
  // W: Custo de Retrabalho = Taxa de Erro * Custo Total Mensal * FTE Investido
  const reworkCost = a.humanErrorRate * a.totalMonthlyCost * fte;
  const ftePostAutomation = Math.round(fte * (1 - a.automationCompression) * 1e6) / 1e6;
  // Economia mensal deve refletir o custo total da atividade (Custo Total Mensal * FTE), não o custo médio por
  // colaborador (que divide por employeeCount e subestima a economia quando há mais de 1 colaborador na linha)
  const costSavings = Math.round(((a.totalMonthlyCost * fte * a.automationCompression) + reworkCost) * 1e6) / 1e6;
  const annualCostSavings = costSavings * 12;
  return { ...a, avgCostPerEmployee, reworkCost, timeInvested, fte, activityCost, ftePostAutomation, costSavings, annualCostSavings };
}

function monthlyRate(annual: number): number {
  return Math.round((Math.pow(1 + annual, 1 / 12) - 1) * 1e6) / 1e6;
}

function parseYearMonth(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
  if (parts.length < 2) return null;
  const y = parseInt(parts[0]);
  const m = parseInt(parts[1]) - 1;
  if (isNaN(y) || isNaN(m)) return null;
  return new Date(y, m, 1);
}

export function useCalculations(
  premises: Premises,
  automations: Automation[],
  recurringCosts: RecurringCost[],
  perpetuityGrowth: number,
) {
  const enabledAutomations = useMemo(() => automations.filter(a => a.enabled !== false), [automations]);
  const months = useMemo(() => generateMonths(premises.startYear, premises.startMonth ?? 1), [premises.startYear, premises.startMonth]);
  const automationCalcs = useMemo(() => enabledAutomations.map(calcAutomation), [enabledAutomations]);

  const salaryInflation = useMemo(() => {
    const result: { accumulated: number; applied: number }[] = [];
    for (let i = 0; i < 84; i++) {
      const yi = Math.floor(i / 12);
      const mi = i % 12;
      const mr = monthlyRate(premises.salaryInflation[yi] || 0);
      if (i === 0) {
        result.push({ accumulated: 1, applied: 1 });
      } else {
        const accumulated = Math.round(result[i - 1].accumulated * (1 + mr) * 1e6) / 1e6;
        const applied = mi === 0 ? result[i - 1].accumulated : result[i - 1].applied;
        result.push({ accumulated, applied });
      }
    }
    return result;
  }, [premises.salaryInflation]);

  const otherInflation = useMemo(() => {
    const result: { accumulated: number; applied: number }[] = [];
    for (let i = 0; i < 84; i++) {
      const yi = Math.floor(i / 12);
      const mi = i % 12;
      const mr = monthlyRate(premises.otherExpensesInflation[yi] || 0);
      if (i === 0) {
        result.push({ accumulated: 1, applied: 1 });
      } else {
        const accumulated = Math.round(result[i - 1].accumulated * (1 + mr) * 1e6) / 1e6;
        const applied = mi === 0 ? result[i - 1].accumulated : result[i - 1].applied;
        result.push({ accumulated, applied });
      }
    }
    return result;
  }, [premises.otherExpensesInflation]);

  const meritFactor = useMemo(() => {
    const result: number[] = [];
    for (let i = 0; i < 84; i++) {
      const yi = Math.floor(i / 12);
      if (yi === 0) {
        result.push(1);
      } else {
        let factor = 1;
        for (let y = 0; y < yi; y++) {
          factor *= (1 + (premises.meritocracy[y] || 0));
        }
        result.push(factor);
      }
    }
    return result;
  }, [premises.meritocracy]);

  const asIsGrowthFactor = useMemo(() => {
    const result: number[] = [];
    for (let i = 0; i < 84; i++) {
      const yi = Math.floor(i / 12);
      result.push(yi === 0 ? 1 : 1 + (premises.backofficeGrowth[yi] || 0));
    }
    return result;
  }, [premises.backofficeGrowth]);

  const waccFactors = useMemo(() => {
    const result: number[] = [];
    for (let i = 0; i < 84; i++) {
      const period = i + 0.5;
      const discount = 1 / Math.pow(1 + premises.wacc, period / 12);
      result.push(discount);
    }
    return result;
  }, [premises.wacc]);

  const getFteForAutomation = (a: AutomationCalc, monthDate: Date): number => {
    const goLive = parseYearMonth(a.goLiveDate);
    return !goLive || monthDate < goLive ? a.fte : a.ftePostAutomation;
  };

  const monthlyData = useMemo(() => {
    const processByName: Record<string, AutomationCalc[]> = {};
    automationCalcs.forEach(ac => {
      const proc = ac.process || 'Sem Processo';
      if (!processByName[proc]) processByName[proc] = [];
      processByName[proc].push(ac);
    });

    // Pre-compute termination cost per month key grouped by process (same logic as OutrosCustosTab)
    const terminationByMonthKey: Record<string, number> = {};
    {
      const threshold = premises.terminationFteThreshold > 0 ? premises.terminationFteThreshold : 1;
      const byProcess: Record<string, { totalReduction: number; latestGoLive: string }> = {};
      automationCalcs.forEach(ac => {
        const reduction = ac.fte - ac.ftePostAutomation;
        if (reduction <= 0 || !ac.goLiveDate) return;
        const proc = ac.process || 'Sem Processo';
        if (!byProcess[proc]) byProcess[proc] = { totalReduction: 0, latestGoLive: ac.goLiveDate };
        byProcess[proc].totalReduction += reduction;
        if (ac.goLiveDate > byProcess[proc].latestGoLive) byProcess[proc].latestGoLive = ac.goLiveDate;
      });
      Object.values(byProcess).forEach(({ totalReduction, latestGoLive }) => {
        const units = Math.floor((totalReduction + 1e-9) / threshold);
        if (units > 0) terminationByMonthKey[latestGoLive] = (terminationByMonthKey[latestGoLive] || 0) + units * premises.terminationCost;
      });
    }

    const data = months.map((month, mi) => {
      let totalFteAsIs = 0;
      let totalFteToBe = 0;
      let payrollAsIs = 0;
      let payrollToBe = 0;
      let reworkSavings = 0;

      const inflFactor = salaryInflation[mi].applied;
      const meritF = meritFactor[mi];
      const growF = asIsGrowthFactor[mi];

      Object.entries(processByName).forEach(([, processAutos]) => {
        let baselineFte = 0;
        let currentFte = 0;
        let baselinePayroll = 0;
        let currentPayroll = 0;

        processAutos.forEach(a => {
          const fteToBe = getFteForAutomation(a, month.date);
          baselineFte += a.fte;
          currentFte += fteToBe;
          // Custo escopado à atividade: Custo Total Mensal × FTE (não a folha inteira do colaborador)
          baselinePayroll += a.totalMonthlyCost * a.fte;
          currentPayroll += a.totalMonthlyCost * fteToBe;

          const goLive = parseYearMonth(a.goLiveDate);
          if (goLive && month.date >= goLive) {
            reworkSavings += a.reworkCost;
          }
        });

        const asIsPayroll = baselinePayroll * inflFactor * meritF * growF;
        const toBePayroll = currentPayroll * inflFactor * meritF;

        totalFteAsIs += baselineFte;
        totalFteToBe += currentFte;
        payrollAsIs += asIsPayroll;
        payrollToBe += toBePayroll;
      });

      let opexIT = 0;
      recurringCosts.forEach(rc => {
        const start = parseYearMonth(rc.startDate);
        const end = parseYearMonth(rc.endDate);
        if (start && end && month.date >= start && month.date <= end) {
          opexIT += rc.monthlyValue * (rc.quantity ?? 1) * otherInflation[mi].applied;
        }
      });

      const monthKey = `${month.date.getFullYear()}-${String(month.date.getMonth() + 1).padStart(2, '0')}`;
      const terminationCost = terminationByMonthKey[monthKey] || 0;

      let consultingCost = 0;
      premises.consultingProjects.forEach(cp => {
        if (cp.installments > 0 && cp.paymentEndDate) {
          const endDate = parseYearMonth(cp.paymentEndDate);
          if (endDate) {
            const installmentAmount = cp.estimatedCost / cp.installments;
            for (let inst = 0; inst < cp.installments; inst++) {
              const instDate = new Date(endDate.getFullYear(), endDate.getMonth() - inst, 1);
              if (instDate.getFullYear() === month.date.getFullYear() && instDate.getMonth() === month.date.getMonth()) {
                consultingCost += installmentAmount * otherInflation[mi].applied;
              }
            }
          }
        }
      });

      const costSavingsPayroll = payrollAsIs - payrollToBe;
      const totalCostSavings = costSavingsPayroll + reworkSavings;
      const totalOpex = opexIT + terminationCost + consultingCost;
      const grossResult = totalCostSavings - totalOpex;
      const tax = grossResult > 0 ? -grossResult * premises.taxRate : 0;
      const netResult = grossResult + tax;
      const freeCashFlow = netResult;

      return {
        month,
        totalFteAsIs,
        totalFteToBe,
        payrollAsIs,
        payrollToBe,
        costSavingsPayroll,
        reworkSavings,
        totalCostSavings,
        opexIT,
        terminationCost,
        consultingCost,
        totalOpex,
        grossResult,
        tax,
        netResult,
        freeCashFlow,
      };
    });

    let cumCF = 0;
    let cumDCF = 0;
    return data.map((d, i) => {
      cumCF += d.freeCashFlow;
      const discounted = d.freeCashFlow * waccFactors[i];
      cumDCF += discounted;
      return { ...d, cumulativeCashFlow: cumCF, discountedCashFlow: discounted, cumulativeDiscountedCashFlow: cumDCF };
    });
  }, [months, automationCalcs, recurringCosts, premises, salaryInflation, otherInflation, meritFactor, asIsGrowthFactor, waccFactors]);

  const annualSummaries: AnnualSummary[] = useMemo(() => {
    const summaries: AnnualSummary[] = [];
    for (let y = 0; y < 7; y++) {
      const yearData = monthlyData.slice(y * 12, (y + 1) * 12);
      if (yearData.length === 0) continue;
      const last = yearData[yearData.length - 1];
      summaries.push({
        yearIndex: y,
        year: yearData[0]?.month.year ?? premises.startYear + y,
        payrollAsIs: yearData.reduce((s, d) => s + d.payrollAsIs, 0),
        payrollToBe: yearData.reduce((s, d) => s + d.payrollToBe, 0),
        costSavingsPayroll: yearData.reduce((s, d) => s + d.costSavingsPayroll, 0),
        reworkSavings: yearData.reduce((s, d) => s + d.reworkSavings, 0),
        totalCostSavings: yearData.reduce((s, d) => s + d.totalCostSavings, 0),
        opexIT: yearData.reduce((s, d) => s + d.opexIT, 0),
        terminationCosts: yearData.reduce((s, d) => s + d.terminationCost, 0),
        consultingCosts: yearData.reduce((s, d) => s + d.consultingCost, 0),
        totalOpex: yearData.reduce((s, d) => s + d.totalOpex, 0),
        grossResult: yearData.reduce((s, d) => s + d.grossResult, 0),
        tax: yearData.reduce((s, d) => s + d.tax, 0),
        netResult: yearData.reduce((s, d) => s + d.netResult, 0),
        freeCashFlow: yearData.reduce((s, d) => s + d.freeCashFlow, 0),
        cumulativeCashFlow: last.cumulativeCashFlow,
        discountedCashFlow: yearData.reduce((s, d) => s + d.discountedCashFlow, 0),
        cumulativeDiscountedCashFlow: last.cumulativeDiscountedCashFlow,
        totalFteAsIs: last.totalFteAsIs,
        totalFteToBe: last.totalFteToBe,
      });
    }
    return summaries;
  }, [monthlyData, premises.startYear, premises.startMonth]);

  const metrics = useMemo(() => {
    const npv3 = monthlyData.slice(0, 36).reduce((s, d) => s + d.discountedCashFlow, 0);
    const npv5 = monthlyData.slice(0, 60).reduce((s, d) => s + d.discountedCashFlow, 0);
    const npv7 = monthlyData.reduce((s, d) => s + d.discountedCashFlow, 0);

    const costOfCapital = Math.pow(1 + premises.wacc, 1 / 12) - 1;
    let terminalValue = 0;
    const monthlyGrowth = perpetuityGrowth !== 0 ? Math.pow(1 + perpetuityGrowth, 1 / 12) - 1 : 0;
    if (costOfCapital > monthlyGrowth) {
      // Base do terminal precisa ser o fluxo livre NÃO descontado do último mês: usar o FC já descontado
      // aqui aplicaria o fator de desconto do mês 84 duas vezes (uma dentro do terminal, outra no npvPerpetuity abaixo)
      const lastFreeCashFlow = monthlyData.length > 0 ? monthlyData[monthlyData.length - 1].freeCashFlow : 0;
      terminalValue = (lastFreeCashFlow * (1 + monthlyGrowth)) / (costOfCapital - monthlyGrowth);
    }
    const lastDiscount = waccFactors.length > 0 ? waccFactors[waccFactors.length - 1] : 1;
    const npvPerpetuity = lastDiscount * terminalValue;
    // npvTotal = horizonte explícito completo (7 anos, mesma base temporal do terminal) + perpetuidade
    const npvTotal = npv7 + npvPerpetuity;

    // TIR precisa de ao menos uma troca de sinal na série: sem um Ano 0 negativo (investimento inicial),
    // os fluxos anuais são só positivos e o método de Newton-Raphson não converge (retorna null).
    // FC_0 = -(OPEX TI Inicial + Consultoria + Custo Rescisório), onde OPEX TI Inicial e Custo
    // Rescisório são os valores do Ano 1 — esses mesmos valores já estão dentro do fluxo de caixa
    // livre do Ano 1, então FC_1 soma de volta |FC_0| pra não contar esse investimento duas vezes.
    const totalConsulting = annualSummaries.reduce((s, a) => s + a.consultingCosts, 0);
    const ano1 = annualSummaries[0];
    const fc0 = -((ano1?.opexIT ?? 0) + totalConsulting + (ano1?.terminationCosts ?? 0));
    const fc1 = (ano1?.freeCashFlow ?? 0) + Math.abs(fc0);
    const annualCFs = [fc0, fc1, ...annualSummaries.slice(1).map(a => a.freeCashFlow)];
    const irr = calculateIRR(annualCFs);

    let paybackMonths: number | null = null;
    for (let i = 0; i < monthlyData.length; i++) {
      if (monthlyData[i].cumulativeCashFlow > 0) {
        paybackMonths = i + 1;
        break;
      }
    }

    const maxExposure = Math.min(...monthlyData.map(d => d.cumulativeDiscountedCashFlow));

    return {
      npv3, npv5, npv7, npvPerpetuity, npvTotal,
      irr, paybackMonths,
      paybackYears: paybackMonths ? paybackMonths / 12 : null,
      maxExposure,
      totalCostSavings: annualSummaries.reduce((s, a) => s + a.totalCostSavings, 0),
      totalOpex: annualSummaries.reduce((s, a) => s + a.totalOpex, 0),
      totalTermination: annualSummaries.reduce((s, a) => s + a.terminationCosts, 0),
      totalConsulting,
      totalTax: annualSummaries.reduce((s, a) => s + Math.abs(a.tax), 0),
      totalPayrollToBe: annualSummaries.reduce((s, a) => s + a.payrollToBe, 0),
    };
  }, [monthlyData, annualSummaries, waccFactors, premises.wacc, perpetuityGrowth]);

  return { months, automationCalcs, monthlyData, annualSummaries, metrics };

}

function calculateIRR(cashflows: number[], guess = 0.1): number | null {
  if (cashflows.length < 2) return null;
  let rate = guess;
  for (let iter = 0; iter < 1000; iter++) {
    let npv = 0;
    let dnpv = 0;
    for (let j = 0; j < cashflows.length; j++) {
      const denom = Math.pow(1 + rate, j);
      npv += cashflows[j] / denom;
      dnpv -= j * cashflows[j] / Math.pow(1 + rate, j + 1);
    }
    if (Math.abs(dnpv) < 1e-12) return null;
    const newRate = rate - npv / dnpv;
    if (Math.abs(newRate - rate) < 1e-7) return newRate;
    rate = newRate;
    if (isNaN(rate) || !isFinite(rate)) return null;
  }
  return null;
}
