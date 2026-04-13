import { useBusinessCase } from '@/context/BusinessCaseContext';
import { MACROPROCESS_MAP, ALL_PROCESSES } from '@/data/macroprocessos';
import { FREQUENCY_OPTIONS } from '@/types/businessCase';
import { calcAutomation } from '@/hooks/useCalculations';
import { formatCurrency, formatNumber } from '@/utils/bc-formatters';
import { PercentageInput } from '@/components/ui/percentage-input';
import { CurrencyInput } from '@/components/ui/currency-input';

export function DataRequestTab() {
  const { automations, addAutomation, updateAutomation, removeAutomation } = useBusinessCase();
  const macroprocesses = Object.keys(MACROPROCESS_MAP);

  const getProcessesForMacro = (macro: string): string[] => MACROPROCESS_MAP[macro] || ALL_PROCESSES;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="bc-section-title">Detalhamento das Iniciativas</h3>
        <button onClick={addAutomation}
          className="bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:bg-primary/90">
          + Adicionar Automação
        </button>
      </div>

      {automations.length === 0 ? (
        <div className="bc-card text-center text-muted-foreground py-12">
          Nenhuma automação adicionada. Clique em "+ Adicionar Automação" para começar.
        </div>
      ) : (
        <div className="space-y-4">
          {automations.map((a, idx) => {
            const calc = calcAutomation(a);
            const availableProcesses = a.macroprocess ? getProcessesForMacro(a.macroprocess) : ALL_PROCESSES;
            const isEnabled = a.enabled !== false;

            return (
              <div key={a.id} className={`bc-card ${!isEnabled ? 'opacity-50' : ''}`}>
                <div className="flex justify-between items-center mb-3">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={isEnabled}
                        onChange={e => updateAutomation(a.id, { enabled: e.target.checked })}
                        className="w-4 h-4 rounded border-border accent-primary" />
                      <span className="text-xs text-muted-foreground">Considerar no BC</span>
                    </label>
                    <span className="text-sm font-semibold text-primary">ID: {idx + 1} — {a.robotName || 'Sem nome'}</span>
                  </div>
                  <button onClick={() => removeAutomation(a.id)} className="text-destructive hover:text-destructive/80 text-sm">✕ Remover</button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3 text-sm">
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Macroprocesso</label>
                    <select className="bc-select" value={a.macroprocess}
                      onChange={e => updateAutomation(a.id, { macroprocess: e.target.value, process: '' })}>
                      <option value="">Selecione...</option>
                      {macroprocesses.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Processo</label>
                    <select className="bc-select" value={a.process}
                      onChange={e => updateAutomation(a.id, { process: e.target.value })}>
                      <option value="">Selecione...</option>
                      {availableProcesses.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Robô / Agente</label>
                    <input className="bc-input" value={a.robotName} onChange={e => updateAutomation(a.id, { robotName: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Frequência</label>
                    <select className="bc-select" value={a.frequency}
                      onChange={e => updateAutomation(a.id, { frequency: e.target.value })}>
                      {FREQUENCY_OPTIONS.map(f => <option key={f.label} value={f.label}>{f.label} ({f.value}x/ano)</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Volume de Transações</label>
                    <input className="bc-input" type="number" value={a.transactionVolume || ''}
                      onChange={e => updateAutomation(a.id, { transactionVolume: parseFloat(e.target.value) || 0 })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Tempo Médio/Transação (min)</label>
                    <input className="bc-input" type="number" step="0.1" value={a.avgTimePerTransaction || ''}
                      onChange={e => updateAutomation(a.id, { avgTimePerTransaction: parseFloat(e.target.value) || 0 })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Qtd. Colaboradores</label>
                    <input className="bc-input" type="number" min="1" value={a.employeeCount || ''}
                      onChange={e => updateAutomation(a.id, { employeeCount: parseInt(e.target.value) || 1 })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Custo Total Mensal da Área (R$)</label>
                    <CurrencyInput value={a.totalMonthlyCost} onChange={n => updateAutomation(a.id, { totalMonthlyCost: n })} placeholder="0,00" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Média Erros Humanos (%)</label>
                    <PercentageInput value={a.humanErrorRate} onChange={v => updateAutomation(a.id, { humanErrorRate: v })} className="bc-input" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Carga Horária Diária</label>
                    <input className="bc-input" type="number" value={a.dailyHours || ''}
                      onChange={e => updateAutomation(a.id, { dailyHours: parseFloat(e.target.value) || 8 })} placeholder="8" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Dias Úteis no Mês</label>
                    <input className="bc-input" type="number" value={a.avgWorkDays || ''}
                      onChange={e => updateAutomation(a.id, { avgWorkDays: parseFloat(e.target.value) || 22 })} placeholder="22" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Go Live Estimado</label>
                    <input className="bc-input" type="month" value={a.goLiveDate}
                      onChange={e => updateAutomation(a.id, { goLiveDate: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Compressão da Automação (%)</label>
                    <PercentageInput value={a.automationCompression} onChange={v => updateAutomation(a.id, { automationCompression: v })} className="bc-input" />
                  </div>
                </div>

                <div className="mt-3">
                  <label className="text-xs text-muted-foreground block mb-1">Passo a Passo do Processo</label>
                  <textarea className="bc-input min-h-[60px]" value={a.stepByStep}
                    onChange={e => updateAutomation(a.id, { stepByStep: e.target.value })} />
                </div>

                <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3 bg-secondary/30 rounded-md p-3">
                  <div>
                    <span className="text-xs text-muted-foreground">Custo Médio Envolvidos</span>
                    <p className="text-sm font-semibold">{formatCurrency(calc.avgCostPerEmployee)}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Custo de Retrabalho</span>
                    <p className="text-sm font-semibold">{formatCurrency(calc.reworkCost)}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Tempo Investido (h)</span>
                    <p className="text-sm font-semibold">{formatNumber(calc.timeInvested, 3)}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">FTE As-Is</span>
                    <p className="text-sm font-semibold">{formatNumber(calc.fte, 3)}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Custo da Atividade</span>
                    <p className="text-sm font-semibold">{formatCurrency(calc.activityCost)}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">FTE Pós Automação</span>
                    <p className="text-sm font-semibold">{formatNumber(calc.ftePostAutomation, 3)}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Custo Evitado (Mensal)</span>
                    <p className="text-sm font-semibold value-positive">{formatCurrency(calc.costSavings)}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Economia Anual</span>
                    <p className="text-sm font-semibold value-positive">{formatCurrency(calc.annualCostSavings)}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
