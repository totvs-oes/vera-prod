export interface ConsultingProject {
  id: string;
  providerName: string;
  projectName: string;
  estimatedCost: number;
  paymentEndDate: string;
  installments: number;
}

export interface Premises {
  clientName: string;
  responsibleName: string;
  startYear: number;
  startMonth: number; // 1-12
  terminationCost: number;
  terminationFteThreshold: number;
  meritocracy: number[];
  salaryInflation: number[];
  otherExpensesInflation: number[];
  wacc: number;
  backofficeGrowth: number[];
  taxRate: number;
  consultingProjects: ConsultingProject[];
}

export interface Automation {
  id: string;
  estimateId?: string;
  macroprocess: string;
  process: string;
  robotName: string;
  stepByStep: string;
  frequency: string;
  transactionVolume: number;
  avgTimePerTransaction: number;
  employeeCount: number;
  totalMonthlyCost: number;
  humanErrorRate: number;
  dailyHours: number;
  avgWorkDays: number;
  goLiveDate: string;
  automationCompression: number;
  enabled: boolean;
}

export interface AutomationCalc extends Automation {
  avgCostPerEmployee: number;
  reworkCost: number;
  timeInvested: number;
  fte: number;
  activityCost: number;
  ftePostAutomation: number;
  costSavings: number;
  annualCostSavings: number;
}

export interface RecurringCost {
  id: string;
  description: string;
  monthlyValue: number;
  quantity: number;
  startDate: string;
  endDate: string;
}

export interface MonthInfo {
  year: number;
  month: number;
  yearIndex: number;
  monthIndex: number;
  label: string;
  date: Date;
}

export interface AnnualSummary {
  yearIndex: number;
  year: number;
  payrollAsIs: number;
  payrollToBe: number;
  costSavingsPayroll: number;
  reworkSavings: number;
  totalCostSavings: number;
  opexIT: number;
  terminationCosts: number;
  consultingCosts: number;
  totalOpex: number;
  grossResult: number;
  tax: number;
  netResult: number;
  freeCashFlow: number;
  cumulativeCashFlow: number;
  discountedCashFlow: number;
  cumulativeDiscountedCashFlow: number;
  totalFteAsIs: number;
  totalFteToBe: number;
}

export interface SavedBusinessCase {
  id: string;
  savedAt: string;
  clientName: string;
  clientId?: string | null;
  responsibleName: string;
  premises: Premises;
  automations: Automation[];
  recurringCosts: RecurringCost[];
  perpetuityGrowth: number;
}

export const FREQUENCY_OPTIONS: { label: string; value: number }[] = [
  { label: 'Diário', value: 260 },
  { label: 'Semanal', value: 52 },
  { label: 'Quinzenal', value: 26 },
  { label: 'Mensal', value: 12 },
  { label: 'Quadrimestral', value: 4 },
  { label: 'Anual', value: 1 },
];

export const DEFAULT_PREMISES: Premises = {
  clientName: '',
  responsibleName: '',
  startYear: new Date().getFullYear(),
  startMonth: new Date().getMonth() + 1,
  terminationCost: 0,
  terminationFteThreshold: 0,
  meritocracy: [0, 0, 0, 0, 0, 0, 0],
  salaryInflation: [0, 0, 0, 0, 0, 0, 0],
  otherExpensesInflation: [0, 0, 0, 0, 0, 0, 0],
  wacc: 0.15,
  backofficeGrowth: [0, 0, 0, 0, 0, 0, 0],
  taxRate: 0.31,
  consultingProjects: [],
};
