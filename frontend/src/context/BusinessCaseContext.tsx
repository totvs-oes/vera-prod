import React, { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { type Premises, type Automation, type RecurringCost, type SavedBusinessCase, DEFAULT_PREMISES } from '@/types/businessCase';
import { generateId } from '@/utils/bc-formatters';
import { apiGetSettings } from '@/lib/api';

interface BusinessCaseState {
  premises: Premises;
  automations: Automation[];
  recurringCosts: RecurringCost[];
  perpetuityGrowth: number;
  savedCases: SavedBusinessCase[];
  setPremises: (p: Premises) => void;
  updatePremises: (partial: Partial<Premises>) => void;
  setAutomations: (a: Automation[]) => void;
  addAutomation: () => void;
  updateAutomation: (id: string, partial: Partial<Automation>) => void;
  removeAutomation: (id: string) => void;
  loadAutomationsFromEstimates: (rows: any[]) => void;
  setRecurringCosts: (r: RecurringCost[]) => void;
  addRecurringCost: () => void;
  updateRecurringCost: (id: string, partial: Partial<RecurringCost>) => void;
  removeRecurringCost: (id: string) => void;
  setPerpetuityGrowth: (v: number) => void;
  saveCase: () => boolean;
  loadCase: (c: SavedBusinessCase) => void;
  deleteCase: (id: string) => void;
  resetAll: () => void;
}

const BusinessCaseContext = createContext<BusinessCaseState | null>(null);

function loadSaved(): SavedBusinessCase[] {
  try {
    const data = localStorage.getItem('bc_saved_cases');
    return data ? JSON.parse(data) : [];
  } catch { return []; }
}

function persistSaved(cases: SavedBusinessCase[]) {
  localStorage.setItem('bc_saved_cases', JSON.stringify(cases));
}

function addMonths(year: number, month: number, n: number) {
  const total = (year * 12 + month - 1) + n;
  return { year: Math.floor(total / 12), month: total % 12 + 1 };
}

function pad2(n: number) { return String(n).padStart(2, '0'); }

function createInitialLicenses(startYear: number, startMonth = 1): RecurringCost[] {
  return Array.from({ length: 7 }, (_, i) => {
    const s = addMonths(startYear, startMonth, i * 12);
    const e = addMonths(startYear, startMonth, i * 12 + 11);
    return {
      id: generateId(),
      description: `Licenciamento Ano ${String(i + 1).padStart(2, '0')}`,
      monthlyValue: 0,
      quantity: 1,
      startDate: `${s.year}-${pad2(s.month)}`,
      endDate: `${e.year}-${pad2(e.month)}`,
    };
  });
}

const FREQ_MAP: Record<string, string> = {
  diario: 'Diário', semanal: 'Semanal', quinzenal: 'Quinzenal',
  mensal: 'Mensal', quadrimestral: 'Quadrimestral', anualmente: 'Anual',
};

function parseBCSettings(rows: { key: string; value: string }[]): Partial<Premises> {
  const map = Object.fromEntries(rows.filter(r => r.key.startsWith('bc_')).map(r => [r.key, r.value]));
  const p = (k: string) => parseFloat(map[k] ?? '');
  const arr = (prefix: string) => Array.from({ length: 7 }, (_, i) => {
    const v = p(`${prefix}_y${i + 1}`);
    return isNaN(v) ? 0 : v;
  });
  const result: Partial<Premises> = {};
  if (!isNaN(p('bc_wacc')))                    result.wacc = p('bc_wacc');
  if (!isNaN(p('bc_taxRate')))                  result.taxRate = p('bc_taxRate');
  if (!isNaN(p('bc_terminationCost')))          result.terminationCost = p('bc_terminationCost');
  if (!isNaN(p('bc_terminationFteThreshold')))  result.terminationFteThreshold = p('bc_terminationFteThreshold');
  if (map['bc_meritocracy_y1'] !== undefined)      result.meritocracy = arr('bc_meritocracy');
  if (map['bc_salaryInflation_y1'] !== undefined)  result.salaryInflation = arr('bc_salaryInflation');
  if (map['bc_otherInflation_y1'] !== undefined)   result.otherExpensesInflation = arr('bc_otherInflation');
  if (map['bc_backofficeGrowth_y1'] !== undefined) result.backofficeGrowth = arr('bc_backofficeGrowth');
  return result;
}

export function BusinessCaseProvider({ children }: { children: ReactNode }) {
  const [premises, setPremises] = useState<Premises>({ ...DEFAULT_PREMISES });
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [recurringCosts, setRecurringCosts] = useState<RecurringCost[]>(() => createInitialLicenses(DEFAULT_PREMISES.startYear, DEFAULT_PREMISES.startMonth));
  const [perpetuityGrowth, setPerpetuityGrowth] = useState(0.02);
  const [savedCases, setSavedCases] = useState<SavedBusinessCase[]>(loadSaved);

  useEffect(() => {
    apiGetSettings()
      .then(rows => {
        const defaults = parseBCSettings(rows);
        if (Object.keys(defaults).length > 0) {
          setPremises(prev => ({ ...prev, ...defaults }));
        }
      })
      .catch(() => {/* silently ignore — keeps DEFAULT_PREMISES */});
  }, []);

  const updatePremises = useCallback((partial: Partial<Premises>) => {
    setPremises(prev => {
      const next = { ...prev, ...partial };
      const yearChanged  = partial.startYear  !== undefined && partial.startYear  !== prev.startYear;
      const monthChanged = partial.startMonth !== undefined && partial.startMonth !== prev.startMonth;
      if (yearChanged || monthChanged) {
        setRecurringCosts(prevRC =>
          prevRC.map((rc, i) => {
            if (rc.description.startsWith('Licenciamento Ano') && i < 7) {
              const s = addMonths(next.startYear, next.startMonth, i * 12);
              const e = addMonths(next.startYear, next.startMonth, i * 12 + 11);
              return { ...rc, startDate: `${s.year}-${pad2(s.month)}`, endDate: `${e.year}-${pad2(e.month)}` };
            }
            return rc;
          })
        );
      }
      return next;
    });
  }, []);

  const loadAutomationsFromEstimates = useCallback((rows: any[]) => {
    setAutomations(prev => {
      const prevByEstimateId = Object.fromEntries(
        prev.filter(a => a.estimateId).map(a => [a.estimateId!, a])
      );
      return rows.map(row => {
        const existing = prevByEstimateId[row.id];
        return {
          id: existing?.id ?? generateId(),
          estimateId: row.id,
          macroprocess: '',
          process: row.area ?? '',
          robotName: row.nome ?? '',
          stepByStep: row.passo_a_passo ?? '',
          frequency: FREQ_MAP[row.frequencia] ?? 'Mensal',
          transactionVolume: Number(row.volume_transacoes ?? 0),
          avgTimePerTransaction: Number(row.tempo_medio_transacao ?? 0),
          employeeCount: Number(row.qtd_colaboradores ?? 0),
          totalMonthlyCost: Number(row.custo_total_mensal ?? 0),
          humanErrorRate: Number(row.media_erros_humanos ?? 0) / 100,
          dailyHours: Number(row.carga_horaria_diaria ?? 8),
          avgWorkDays: Number(row.media_dias_mes ?? 22),
          goLiveDate: existing?.goLiveDate ?? '',
          automationCompression: existing?.automationCompression ?? 0,
          enabled: existing?.enabled !== false,
        };
      });
    });
  }, []);

  const addAutomation = useCallback(() => {
    const newA: Automation = {
      id: generateId(), macroprocess: '', process: '', robotName: '', stepByStep: '',
      frequency: 'Mensal', transactionVolume: 0, avgTimePerTransaction: 0,
      employeeCount: 1, totalMonthlyCost: 0, humanErrorRate: 0,
      dailyHours: 8, avgWorkDays: 22, goLiveDate: '', automationCompression: 0,
      enabled: true,
    };
    setAutomations(prev => [...prev, newA]);
  }, []);

  const updateAutomation = useCallback((id: string, partial: Partial<Automation>) => {
    setAutomations(prev => prev.map(a => a.id === id ? { ...a, ...partial } : a));
  }, []);

  const removeAutomation = useCallback((id: string) => {
    setAutomations(prev => prev.filter(a => a.id !== id));
  }, []);

  const addRecurringCost = useCallback(() => {
    const rc: RecurringCost = { id: generateId(), description: '', monthlyValue: 0, quantity: 1, startDate: '', endDate: '' };
    setRecurringCosts(prev => [...prev, rc]);
  }, []);

  const updateRecurringCost = useCallback((id: string, partial: Partial<RecurringCost>) => {
    setRecurringCosts(prev => prev.map(r => r.id === id ? { ...r, ...partial } : r));
  }, []);

  const removeRecurringCost = useCallback((id: string) => {
    setRecurringCosts(prev => prev.filter(r => r.id !== id));
  }, []);

  const saveCase = useCallback((): boolean => {
    const existing = savedCases.find(
      c => c.clientName === premises.clientName &&
           automations.some(a => c.automations?.some(ca => ca.robotName === a.robotName))
    );

    const newCase: SavedBusinessCase = {
      id: existing?.id || generateId(),
      savedAt: new Date().toISOString(),
      clientName: premises.clientName,
      responsibleName: premises.responsibleName,
      premises: { ...premises },
      automations: [...automations],
      recurringCosts: [...recurringCosts],
      perpetuityGrowth,
    };

    const updated = existing
      ? savedCases.map(c => c.id === existing.id ? newCase : c)
      : [...savedCases, newCase];

    setSavedCases(updated);
    persistSaved(updated);
    return !!existing;
  }, [premises, automations, recurringCosts, perpetuityGrowth, savedCases]);

  const loadCase = useCallback((c: SavedBusinessCase) => {
    setPremises(c.premises);
    setAutomations(c.automations.map(a => ({ ...a, enabled: a.enabled !== false })));
    setRecurringCosts(c.recurringCosts);
    setPerpetuityGrowth(c.perpetuityGrowth);
  }, []);

  const deleteCase = useCallback((id: string) => {
    const updated = savedCases.filter(c => c.id !== id);
    setSavedCases(updated);
    persistSaved(updated);
  }, [savedCases]);

  const resetAll = useCallback(() => {
    setPremises({ ...DEFAULT_PREMISES });
    setAutomations([]);
    setRecurringCosts(createInitialLicenses(DEFAULT_PREMISES.startYear, DEFAULT_PREMISES.startMonth));
    setPerpetuityGrowth(0.02);
  }, []);

  return (
    <BusinessCaseContext.Provider value={{
      premises, automations, recurringCosts, perpetuityGrowth, savedCases,
      setPremises, updatePremises, setAutomations, addAutomation, updateAutomation, removeAutomation, loadAutomationsFromEstimates,
      setRecurringCosts, addRecurringCost, updateRecurringCost, removeRecurringCost,
      setPerpetuityGrowth, saveCase, loadCase, deleteCase, resetAll,
    }}>
      {children}
    </BusinessCaseContext.Provider>
  );
}

export function useBusinessCase() {
  const ctx = useContext(BusinessCaseContext);
  if (!ctx) throw new Error('useBusinessCase must be inside BusinessCaseProvider');
  return ctx;
}
