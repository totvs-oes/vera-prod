import { useBusinessCase } from '@/context/BusinessCaseContext';
import { FREQUENCY_OPTIONS } from '@/types/businessCase';
import { calcAutomation } from '@/hooks/useCalculations';
import { formatCurrency, formatNumber, formatPercent } from '@/utils/bc-formatters';
import { PercentageInput } from '@/components/ui/percentage-input';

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
          <p className="text-xs text-muted-foreground">
            Dados importados da calculadora de viabilidade — somente leitura. Para alterar, edite na calculadora.
          </p>

          {automations.map((a, idx) => {
            const calc = calcAutomation(a);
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
                    <span className="text-sm font-semibold text-primary">
                      ID: {idx + 1} — {a.robotName || 'Sem nome'}
                    </span>
                  </div>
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
          })}
        </div>
      )}
    </div>
  );
}
