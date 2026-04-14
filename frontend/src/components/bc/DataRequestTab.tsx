import { useBusinessCase } from '@/context/BusinessCaseContext';
import { calcAutomation } from '@/hooks/useCalculations';
import { formatCurrency, formatNumber, formatPercent } from '@/utils/bc-formatters';
import { PercentageInput } from '@/components/ui/percentage-input';
import { Bot, BrainCircuit } from 'lucide-react';

function ReadField({ value }: { value: string | number }) {
  return (
    <div className="bc-input bg-secondary/30 text-foreground cursor-default select-text">
      {value === '' || value === 0 ? <span className="text-muted-foreground">—</span> : value}
    </div>
  );
}

export function DataRequestTab() {
  const { automations, updateAutomation, premises } = useBusinessCase();

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="bc-section-title">Detalhamento das Iniciativas</h3>
        {automations.length === 0 && premises.clientName && (
          <p className="text-xs text-amber-400">Nenhuma automação encontrada para este cliente na calculadora.</p>
        )}
      </div>

      {!premises.clientName ? (
        <div className="bc-card text-center text-muted-foreground py-12">
          Selecione um cliente na aba Premissas para carregar as automações.
        </div>
      ) : automations.length === 0 ? (
        <div className="bc-card text-center text-muted-foreground py-12">
          Nenhuma automação cadastrada na calculadora para o cliente <strong>{premises.clientName}</strong>.
        </div>
      ) : (
        <div className="space-y-4">
          {/* ── Painel de seleção rápida ─────────────────────────────── */}
          <div className="bc-card">
            <p className="text-xs text-muted-foreground mb-3">
              Selecione as iniciativas que deseja visualizar e considerar no Business Case.
            </p>
            <div className="flex flex-wrap gap-2">
              {automations.map((a, idx) => {
                const isEnabled = a.enabled !== false;
                const isAI = !!(a as any).estimateId && false; // placeholder for type detection
                return (
                  <button
                    key={a.id}
                    onClick={() => updateAutomation(a.id, { enabled: !isEnabled })}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-all ${
                      isEnabled
                        ? 'bg-primary/10 border-primary/40 text-primary'
                        : 'bg-secondary/30 border-border text-muted-foreground line-through'
                    }`}
                  >
                    <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      isEnabled ? 'bg-primary border-primary' : 'border-muted-foreground'
                    }`}>
                      {isEnabled && (
                        <svg className="w-2.5 h-2.5 text-primary-foreground" fill="none" viewBox="0 0 12 12">
                          <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    <span className="text-muted-foreground font-normal mr-0.5">#{idx + 1}</span>
                    {a.robotName || 'Sem nome'}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-3 mt-3 pt-3 border-t border-border">
              <button
                onClick={() => automations.forEach(a => updateAutomation(a.id, { enabled: true }))}
                className="text-xs text-primary hover:text-primary/80 font-medium"
              >
                Selecionar todos
              </button>
              <button
                onClick={() => automations.forEach(a => updateAutomation(a.id, { enabled: false }))}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Desmarcar todos
              </button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Dados importados da calculadora de viabilidade — somente leitura. Para alterar, edite na calculadora.
          </p>

          {/* ── Cards de detalhe (apenas selecionados) ──────────────── */}
          {automations.filter(a => a.enabled !== false).length === 0 ? (
            <div className="bc-card text-center text-muted-foreground py-8 text-sm">
              Nenhuma iniciativa selecionada. Marque ao menos uma no painel acima.
            </div>
          ) : (
            automations.map((a, idx) => {
              if (a.enabled === false) return null;
              const calc = calcAutomation(a);

              return (
                <div key={a.id} className="bc-card">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-sm font-semibold text-primary">
                      #{idx + 1} — {a.robotName || 'Sem nome'}
                    </span>
                    {a.process && (
                      <span className="text-xs text-muted-foreground bg-secondary/40 px-2 py-0.5 rounded">
                        {a.process}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3 text-sm">
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Área / Departamento</label>
                      <ReadField value={a.process} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Robô / Agente</label>
                      <ReadField value={a.robotName} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Frequência</label>
                      <ReadField value={a.frequency} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Volume de Transações</label>
                      <ReadField value={a.transactionVolume} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Tempo Médio/Transação (min)</label>
                      <ReadField value={a.avgTimePerTransaction} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Qtd. Colaboradores</label>
                      <ReadField value={a.employeeCount} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Custo Total Mensal (R$)</label>
                      <ReadField value={formatCurrency(a.totalMonthlyCost)} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Média Erros Humanos (%)</label>
                      <ReadField value={formatPercent(a.humanErrorRate)} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Carga Horária Diária</label>
                      <ReadField value={a.dailyHours} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Dias Úteis no Mês</label>
                      <ReadField value={a.avgWorkDays} />
                    </div>

                    {/* Editable BC-specific fields */}
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Go Live Estimado</label>
                      <input className="bc-input" type="month" value={a.goLiveDate}
                        onChange={e => updateAutomation(a.id, { goLiveDate: e.target.value })} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Compressão da Automação (%)</label>
                      <PercentageInput value={a.automationCompression}
                        onChange={v => updateAutomation(a.id, { automationCompression: v })}
                        className="bc-input" />
                    </div>
                  </div>

                  {a.stepByStep && (
                    <div className="mt-3">
                      <label className="text-xs text-muted-foreground block mb-1">Passo a Passo do Processo</label>
                      <div className="bc-input bg-secondary/30 min-h-[60px] text-xs whitespace-pre-wrap">{a.stepByStep}</div>
                    </div>
                  )}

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
            })
          )}
        </div>
      )}
    </div>
  );
}
