import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { type Premises, type Automation, type RecurringCost, type SavedBusinessCase, DEFAULT_PREMISES } from '@/types/businessCase';
import { generateId } from '@/utils/bc-formatters';
import { apiGetSettings, apiGetBusinessCases, apiCreateBusinessCase, apiUpdateBusinessCase, apiDeleteBusinessCase, apiGetEstimates } from '@/lib/api';
import { calculateRPA } from '@/lib/rpa-calculator';
import { calculateAI } from '@/lib/ai-calculator';

interface BusinessCaseState {
  premises: Premises;
  automations: Automation[];
  recurringCosts: RecurringCost[];
  perpetuityGrowth: number;
  savedCases: SavedBusinessCase[];
  isReadOnly: boolean;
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
  saveCase: () => Promise<boolean>;
  loadCase: (c: SavedBusinessCase) => Promise<void>;
  deleteCase: (id: string) => Promise<void>;
  resetAll: () => void;
}

const BusinessCaseContext = createContext<BusinessCaseState | null>(null);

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
      description: `Licenciamento Ano ${i + 1}`,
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

export function BusinessCaseProvider({ children, isReadOnly = false }: { children: ReactNode; isReadOnly?: boolean }) {
  const [premises, setPremises] = useState<Premises>({ ...DEFAULT_PREMISES });
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [recurringCosts, setRecurringCosts] = useState<RecurringCost[]>(() => createInitialLicenses(DEFAULT_PREMISES.startYear, DEFAULT_PREMISES.startMonth));
  const [perpetuityGrowth, setPerpetuityGrowth] = useState(0.02);
  const [savedCases, setSavedCases] = useState<SavedBusinessCase[]>([]);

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

  useEffect(() => {
    apiGetBusinessCases()
      .then(rows => setSavedCases(rows))
      .catch(() => {/* silently ignore */});
  }, []);

  const updatePremises = useCallback((partial: Partial<Premises>) => {
    setPremises(prev => {
      const next = { ...prev, ...partial };
      const yearChanged  = partial.startYear  !== undefined && partial.startYear  !== prev.startYear;
      const monthChanged = partial.startMonth !== undefined && partial.startMonth !== prev.startMonth;
      if (yearChanged || monthChanged) {
        setRecurringCosts(prevRC =>
          prevRC.map((rc, i) => {
            if (i < 7) {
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

        // Calculate % Automação from the estimate inputs
        let percentualAutomacao = 0;
        try {
          if (row.type === 'ai') {
            const r = calculateAI({
              cliente: row.cliente ?? '', area: row.area ?? '', responsavel: row.responsavel ?? '',
              nomeAgente: row.nome ?? '', sistemasUtilizados: row.sistemas_utilizados ?? '',
              passoAPasso: row.passo_a_passo ?? '', padraoERP: row.padrao_erp ?? '',
              linkEspecificacao: row.link_especificacao ?? '', nivelRaciocinio: row.nivel_raciocinio ?? '',
              entradaDados: row.entrada_dados ?? '', estabilidadeProcesso: row.estabilidade_processo ?? '',
              estabilidadeSistemas: row.estabilidade_sistemas ?? '', autenticacaoAvancada: row.autenticacao_avancada ?? '',
              frequencia: row.frequencia ?? '', volumeTransacoes: Number(row.volume_transacoes ?? 0),
              tempoMedioTransacao: Number(row.tempo_medio_transacao ?? 0), qtdColaboradores: Number(row.qtd_colaboradores ?? 0),
              custoTotalMensal: Number(row.custo_total_mensal ?? 0), mediaErrosHumanos: Number(row.media_erros_humanos ?? 0),
              cargaHorariaDiaria: Number(row.carga_horaria_diaria ?? 8), mediaDiasMes: Number(row.media_dias_mes ?? 22),
              aprendizadoContinuo: row.aprendizado_continuo ?? '', qtdEtapas: row.qtd_etapas ?? '',
              dificuldadeDecisoes: row.dificuldade_decisoes ?? '', mediaCasosIncompletos: Number(row.media_casos_incompletos ?? 0),
              qtdAplicacoes: row.qtd_aplicacoes ?? '', apisIntegrados: row.apis_integrados ?? '',
              percentualDigital: Number(row.percentual_digital ?? 0), dadosEscaneados: row.dados_escaneados ?? '',
              percentualNaoEstruturado: row.percentual_nao_estruturado ?? '',
              documentacao: Number(row.documentacao ?? 0), homologacao: Number(row.homologacao ?? 0),
              operacaoAssistida: Number(row.operacao_assistida ?? 0), acrescimoHoras: Number(row.acrescimo_horas ?? 0),
              margemPercentual: Number(row.margem_percentual ?? 15), percentualSustentacao: Number(row.percentual_sustentacao ?? 5),
              custoMedioRPA: Number(row.custo_medio_rpa ?? 200), custoImplantacao: Number(row.custo_implantacao ?? 0), comentarios: '',
            });
            percentualAutomacao = r.percentualAutomacao;
          } else {
            const r = calculateRPA({
              cliente: row.cliente ?? '', area: row.area ?? '', responsavel: row.responsavel ?? '',
              nomeAutomacao: row.nome ?? '', passoAPasso: row.passo_a_passo ?? '',
              sistemasUtilizados: row.sistemas_utilizados ?? '', linkEspecificacao: row.link_especificacao ?? '',
              decisaoRegras: row.decisao_regras ?? '', entradaDados: row.entrada_dados ?? '',
              mudancaProcesso: row.mudanca_processo ?? '', mudancaSistema: row.mudanca_sistema ?? '',
              captcha: row.captcha ?? '', frequencia: row.frequencia ?? '',
              volumeTransacoes: Number(row.volume_transacoes ?? 0), tempoMedioTransacao: Number(row.tempo_medio_transacao ?? 0),
              qtdColaboradores: Number(row.qtd_colaboradores ?? 0), custoTotalMensal: Number(row.custo_total_mensal ?? 0),
              cargaHorariaDiaria: Number(row.carga_horaria_diaria ?? 8), mediaDiasMes: Number(row.media_dias_mes ?? 22),
              mediaErrosHumanos: Number(row.media_erros_humanos ?? 0), picosProcesso: row.picos_processo ?? '',
              qtdEtapas: row.qtd_etapas ?? '', dificuldadeDecisoes: row.dificuldade_decisoes ?? '',
              mediaCasosIncompletos: Number(row.media_casos_incompletos ?? 0), qtdAplicacoes: row.qtd_aplicacoes ?? '',
              citrixVDI: row.citrix_vdi ?? '', tiposAcoes: row.tipos_acoes ?? [],
              percentualDigital: Number(row.percentual_digital ?? 0), dadosEscaneados: row.dados_escaneados ?? '',
              percentualEstruturado: row.percentual_estruturado ?? '',
              documentacao: Number(row.documentacao ?? 0), homologacao: Number(row.homologacao ?? 0),
              operacaoAssistida: Number(row.operacao_assistida ?? 0), acrescimoHoras: Number(row.acrescimo_horas ?? 0),
              margemPercentual: Number(row.margem_percentual ?? 15), percentualSustentacao: Number(row.percentual_sustentacao ?? 5),
              custoMedioRPA: Number(row.custo_medio_rpa ?? 200), custoImplantacao: Number(row.custo_implantacao ?? 0), comentarios: '',
            });
            percentualAutomacao = r.percentualAutomacao;
          }
        } catch { percentualAutomacao = 0; }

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
          automationCompression: existing?.automationCompression ?? percentualAutomacao,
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
    setRecurringCosts(prev => {
      const last = prev[prev.length - 1];
      let startDate = '';
      let endDate = '';
      if (last?.endDate) {
        const [y, m] = last.endDate.split('-').map(Number);
        const s = addMonths(y, m, 1);
        const e = addMonths(y, m, 12);
        startDate = `${s.year}-${pad2(s.month)}`;
        endDate = `${e.year}-${pad2(e.month)}`;
      }

      const rc: RecurringCost = {
        id: generateId(),
        description: '',
        monthlyValue: last?.monthlyValue ?? 0,
        quantity: last?.quantity ?? 1,
        startDate,
        endDate,
      };
      return [...prev, rc];
    });
  }, []);

  const updateRecurringCost = useCallback((id: string, partial: Partial<RecurringCost>) => {
    setRecurringCosts(prev => prev.map(r => r.id === id ? { ...r, ...partial } : r));
  }, []);

  const removeRecurringCost = useCallback((id: string) => {
    setRecurringCosts(prev => prev.filter(r => r.id !== id));
  }, []);

  const saveCase = useCallback(async (): Promise<boolean> => {
    const existing = savedCases.find(
      c => c.clientName === premises.clientName &&
           automations.some(a => c.automations?.some(ca => ca.robotName === a.robotName))
    );

    const payload = {
      clientName: premises.clientName,
      responsibleName: premises.responsibleName,
      premises: { ...premises },
      automations: [...automations],
      recurringCosts: [...recurringCosts],
      perpetuityGrowth,
    };

    if (existing) {
      const { savedAt } = await apiUpdateBusinessCase(existing.id, payload);
      setSavedCases(prev => prev.map(c => c.id === existing.id
        ? { ...c, ...payload, savedAt }
        : c
      ));
      return true;
    } else {
      const { id, savedAt } = await apiCreateBusinessCase(payload);
      const newCase: SavedBusinessCase = { id, savedAt, ...payload };
      setSavedCases(prev => [newCase, ...prev]);
      return false;
    }
  }, [premises, automations, recurringCosts, perpetuityGrowth, savedCases]);

  const loadCase = useCallback(async (c: SavedBusinessCase) => {
    setPremises(c.premises);
    // Snapshot salvo primeiro: preserva goLiveDate/automationCompression/enabled já customizados neste BC,
    // que loadAutomationsFromEstimates reaproveita abaixo ao casar por estimateId.
    setAutomations(c.automations.map(a => ({ ...a, enabled: a.enabled !== false })));
    setRecurringCosts(c.recurringCosts);
    setPerpetuityGrowth(c.perpetuityGrowth);

    // Revalida contra a tabela estimates: custo total mensal e demais campos da calculadora podem ter
    // mudado desde que este BC foi salvo, e o snapshot em business_cases não acompanha essas edições.
    if (!c.premises.clientName) return;
    try {
      const rows = await apiGetEstimates();
      const clientRows = rows.filter((r: any) => r.cliente === c.premises.clientName);
      loadAutomationsFromEstimates(clientRows);
    } catch {
      // mantém o snapshot salvo se a busca falhar
    }
  }, [loadAutomationsFromEstimates]);

  const deleteCase = useCallback(async (id: string) => {
    await apiDeleteBusinessCase(id);
    setSavedCases(prev => prev.filter(c => c.id !== id));
  }, []);

  const resetAll = useCallback(() => {
    setPremises({ ...DEFAULT_PREMISES });
    setAutomations([]);
    setRecurringCosts(createInitialLicenses(DEFAULT_PREMISES.startYear, DEFAULT_PREMISES.startMonth));
    setPerpetuityGrowth(0.02);
  }, []);

  return (
    <BusinessCaseContext.Provider value={{
      premises, automations, recurringCosts, perpetuityGrowth, savedCases, isReadOnly,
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
