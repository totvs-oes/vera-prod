import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
  PipelineCard, PipelineColumn, PipelineHistoryEntry,
  Temperature, Priority, Technology,
  ACTION_LABELS, emptyCard, calcScore,
} from '@/types/pipeline';
import { apiGetPipelineHistory, apiAddPipelineHistory } from '@/lib/api';
import { usePipeline } from '@/context/PipelineContext';
import { toast } from 'sonner';
import { Loader2, Trash2, Save, History, Plus, Lock, Clock } from 'lucide-react';

interface Props {
  card: PipelineCard | null;
  defaultColumnId?: string;
  onClose: () => void;
}

const TEMP_OPTIONS: { value: Temperature; label: string; dot: string }[] = [
  { value: 'quente', label: 'Quente', dot: 'bg-red-500' },
  { value: 'morno', label: 'Morno', dot: 'bg-amber-400' },
  { value: 'frio', label: 'Frio', dot: 'bg-blue-400' },
];

const PRIORITY_OPTIONS: { value: Priority; label: string; cls: string }[] = [
  { value: 'alta', label: 'Alta', cls: 'text-red-700 bg-red-100 border-red-200' },
  { value: 'media', label: 'Média', cls: 'text-amber-700 bg-amber-100 border-amber-200' },
  { value: 'baixa', label: 'Baixa', cls: 'text-slate-600 bg-slate-100 border-slate-200' },
];

const TECH_OPTIONS: { value: Technology; label: string; cls: string }[] = [
  { value: 'RPA', label: 'RPA', cls: 'text-blue-700 bg-blue-100 border-blue-200' },
  { value: 'IA', label: 'IA', cls: 'text-purple-700 bg-purple-100 border-purple-200' },
  { value: 'RPA+IA', label: 'RPA+IA', cls: 'text-teal-700 bg-teal-100 border-teal-200' },
];

const STATUS_OPTIONS = [
  'Aguardando retorno',
  'Workshop agendado',
  'Proposta enviada',
  'Reunião agendada',
  'Em análise',
  'Aguardando documentação',
  'Negociação em andamento',
];

const SCORE_DIMS = [
  { key: 'scoreFinancial' as keyof PipelineCard, label: 'Potencial financeiro' },
  { key: 'scoreOpportunities' as keyof PipelineCard, label: 'Qtd. oportunidades' },
  { key: 'scoreConversion' as keyof PipelineCard, label: 'Prob. conversão' },
  { key: 'scoreUrgency' as keyof PipelineCard, label: 'Urgência' },
  { key: 'scoreData' as keyof PipelineCard, label: 'Disponibilidade de dados' },
  { key: 'scoreComplexity' as keyof PipelineCard, label: 'Complexidade' },
];

function ScorePip({ active }: { active: boolean }) {
  return <div className={cn('w-5 h-5 rounded-full border-2 transition-colors', active ? 'bg-primary border-primary' : 'bg-muted border-border')} />;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">{label}</label>
      {children}
    </div>
  );
}

const inputCls = 'w-full h-8 rounded-md border border-border bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring';

export function CardDetailModal({ card, defaultColumnId, onClose }: Props) {
  const { columns, createCard, updateCard, deleteCard } = usePipeline();
  const isNew = !card;

  const [form, setForm] = useState<Omit<PipelineCard, 'id' | 'createdAt' | 'updatedAt'>>(
    card ?? emptyCard(defaultColumnId ?? columns[0]?.id ?? '')
  );
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'info' | 'score' | 'history'>('info');
  const [history, setHistory] = useState<PipelineHistoryEntry[]>([]);
  const [histLoading, setHistLoading] = useState(false);
  const [contactNote, setContactNote] = useState('');
  const [addingContact, setAddingContact] = useState(false);

  useEffect(() => {
    setForm(card ?? emptyCard(defaultColumnId ?? columns[0]?.id ?? ''));
    setTab('info');
    setHistory([]);
  }, [card, defaultColumnId, columns]);

  useEffect(() => {
    if (tab === 'history' && card) {
      setHistLoading(true);
      apiGetPipelineHistory(card.id).then(setHistory).finally(() => setHistLoading(false));
    }
  }, [tab, card]);

  const set = <K extends keyof typeof form>(key: K, value: typeof form[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const score = calcScore({ ...form, id: '', createdAt: '', updatedAt: '' } as PipelineCard);

  const handleSave = async () => {
    if (!form.clientName.trim()) {
      toast.error('Nome do cliente é obrigatório');
      return;
    }
    setSaving(true);
    try {
      if (isNew) {
        const created = await createCard(form);
        if (created) { toast.success('Cliente adicionado ao pipeline'); onClose(); }
      } else {
        const updated = await updateCard(card.id, form);
        if (updated) { toast.success('Card atualizado'); onClose(); }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!card) return;
    await deleteCard(card.id);
    onClose();
  };

  const handleAddContact = async () => {
    if (!card || !contactNote.trim()) return;
    setAddingContact(true);
    try {
      await apiAddPipelineHistory(card.id, { action: 'contact', detail: contactNote.trim() });
      toast.success('Contato registrado');
      setContactNote('');
      const updated = await apiGetPipelineHistory(card.id);
      setHistory(updated);
    } catch {
      toast.error('Erro ao registrar contato');
    } finally {
      setAddingContact(false);
    }
  };

  const colLabel = columns.find(c => c.id === form.columnId)?.name ?? '';

  return (
    <Dialog open onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-2xl flex flex-col p-0 gap-0" style={{ maxHeight: '90vh' }}>
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
          <DialogTitle className="text-base">
            {isNew ? 'Novo cliente no pipeline' : form.clientName || 'Editar card'}
          </DialogTitle>
          {!isNew && colLabel && (
            <p className="text-xs text-muted-foreground">{colLabel}</p>
          )}
        </DialogHeader>

        {/* Tabs */}
        <div className="flex border-b border-border px-5 shrink-0">
          {(['info', 'score', 'history'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                'px-3 py-2 text-xs font-medium border-b-2 -mb-px transition-colors',
                tab === t ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t === 'info' ? 'Informações' : t === 'score' ? 'Pontuação' : 'Histórico'}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">

          {tab === 'info' && (
            <>
              {/* Row 1 */}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Cliente *">
                  <input
                    className={inputCls}
                    value={form.clientName}
                    onChange={e => set('clientName', e.target.value)}
                    placeholder="Nome do cliente"
                    autoFocus
                  />
                </Field>
                <Field label="Responsável">
                  <input
                    className={inputCls}
                    value={form.responsible}
                    onChange={e => set('responsible', e.target.value)}
                    placeholder="Nome do consultor"
                  />
                </Field>
              </div>

              {/* Etapa */}
              <Field label="Etapa">
                <select
                  className={inputCls}
                  value={form.columnId}
                  onChange={e => set('columnId', e.target.value)}
                >
                  {columns.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </Field>

              {/* Temperature */}
              <Field label="Temperatura">
                <div className="flex gap-2">
                  {TEMP_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => set('temperature', opt.value)}
                      className={cn(
                        'flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors',
                        form.temperature === opt.value
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border text-muted-foreground hover:border-muted-foreground'
                      )}
                    >
                      <div className={cn('w-2 h-2 rounded-full', opt.dot)} />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </Field>

              {/* Priority + Technology */}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Prioridade">
                  <div className="flex gap-1.5">
                    {PRIORITY_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => set('priority', opt.value)}
                        className={cn(
                          'flex-1 py-1.5 rounded-md border text-xs font-medium transition-all',
                          form.priority === opt.value ? opt.cls : 'border-border text-muted-foreground hover:border-muted-foreground'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Tecnologia">
                  <div className="flex gap-1.5">
                    {TECH_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => set('technology', opt.value)}
                        className={cn(
                          'flex-1 py-1.5 rounded-md border text-xs font-medium transition-all',
                          form.technology === opt.value ? opt.cls : 'border-border text-muted-foreground hover:border-muted-foreground'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>

              {/* Status */}
              <Field label="Status atual">
                <div className="flex gap-2">
                  <input
                    className={cn(inputCls, 'flex-1')}
                    list="status-options"
                    value={form.currentStatus}
                    onChange={e => set('currentStatus', e.target.value)}
                    placeholder="Ex: Aguardando retorno..."
                  />
                  <datalist id="status-options">
                    {STATUS_OPTIONS.map(s => <option key={s} value={s} />)}
                  </datalist>
                </div>
              </Field>

              {/* Metrics */}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Qtd. oportunidades">
                  <input
                    type="number"
                    min={0}
                    className={inputCls}
                    value={form.opportunitiesCount}
                    onChange={e => set('opportunitiesCount', Number(e.target.value))}
                  />
                </Field>
                <Field label="Valor potencial (R$)">
                  <input
                    type="number"
                    min={0}
                    className={inputCls}
                    value={form.estimatedValue}
                    onChange={e => set('estimatedValue', Number(e.target.value))}
                    placeholder="0"
                  />
                </Field>
              </div>

              {/* Last contact */}
              <Field label="Último contato">
                <input
                  type="date"
                  className={inputCls}
                  value={form.lastContactAt ? form.lastContactAt.slice(0, 10) : ''}
                  onChange={e => set('lastContactAt', e.target.value || null)}
                />
              </Field>

              {/* Next step */}
              <Field label="Próximo passo">
                <textarea
                  rows={2}
                  className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none"
                  value={form.nextStep}
                  onChange={e => set('nextStep', e.target.value)}
                  placeholder="O que precisa acontecer a seguir..."
                />
              </Field>

              {/* Notes */}
              <Field label="Notas internas">
                <textarea
                  rows={3}
                  className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none"
                  value={form.notes}
                  onChange={e => set('notes', e.target.value)}
                  placeholder="Informações internas, contexto, observações..."
                />
              </Field>

              {/* Blocked */}
              <div className="flex items-start gap-3 p-3 rounded-lg border border-border bg-muted/30">
                <input
                  type="checkbox"
                  id="blocked"
                  checked={form.blocked}
                  onChange={e => set('blocked', e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-rose-500"
                />
                <div className="flex-1">
                  <label htmlFor="blocked" className="flex items-center gap-1.5 text-sm font-medium text-foreground cursor-pointer">
                    <Lock className="w-3.5 h-3.5 text-rose-500" />
                    Travado / bloqueio identificado
                  </label>
                  {form.blocked && (
                    <textarea
                      rows={2}
                      className="mt-2 w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none"
                      value={form.blockedReason}
                      onChange={e => set('blockedReason', e.target.value)}
                      placeholder="Descreva o bloqueio..."
                    />
                  )}
                </div>
              </div>
            </>
          )}

          {tab === 'score' && (
            <>
              {/* Score total */}
              <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-muted/30">
                <div className="text-center">
                  <p className="text-3xl font-bold text-foreground">{score}</p>
                  <p className="text-[11px] text-muted-foreground">/ 100</p>
                </div>
                <div className="flex-1">
                  <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        score >= 70 ? 'bg-emerald-500' : score >= 40 ? 'bg-amber-400' : 'bg-rose-400'
                      )}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1.5">
                    {score >= 70 ? 'Alta prioridade — cliente quente' : score >= 40 ? 'Prioridade média — manter engajamento' : 'Baixa prioridade — atenção necessária'}
                  </p>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Avalie cada dimensão de 1 (baixo) a 5 (alto). O score é a média ponderada × 20.
              </p>

              <div className="space-y-4">
                {SCORE_DIMS.map(dim => {
                  const val = form[dim.key] as number;
                  return (
                    <div key={dim.key}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-medium text-foreground">{dim.label}</span>
                        <span className="text-xs text-muted-foreground">{val}/5</span>
                      </div>
                      <div className="flex gap-2">
                        {[1, 2, 3, 4, 5].map(n => (
                          <button
                            key={n}
                            onClick={() => set(dim.key as keyof typeof form, n as any)}
                            className={cn(
                              'flex-1 h-8 rounded-md border text-xs font-bold transition-colors',
                              val >= n
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'bg-muted text-muted-foreground border-border hover:border-primary/50'
                            )}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'history' && (
            <>
              {/* Register contact */}
              <div className="flex gap-2">
                <input
                  className={cn(inputCls, 'flex-1')}
                  value={contactNote}
                  onChange={e => setContactNote(e.target.value)}
                  placeholder="Registrar contato ou comentário..."
                  onKeyDown={e => e.key === 'Enter' && handleAddContact()}
                />
                <button
                  onClick={handleAddContact}
                  disabled={!contactNote.trim() || addingContact}
                  className="flex items-center gap-1.5 px-3 h-8 rounded-md bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50 hover:bg-primary/90 transition-colors"
                >
                  {addingContact ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Registrar
                </button>
              </div>

              {/* History list */}
              {histLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : history.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  Nenhuma atividade registrada
                </div>
              ) : (
                <div className="space-y-2">
                  {history.map(h => (
                    <div key={h.id} className="flex gap-3 py-2.5 border-b border-border last:border-0">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-foreground">
                            {ACTION_LABELS[h.action] ?? h.action}
                            {h.oldValue && h.newValue && (
                              <span className="text-muted-foreground font-normal"> · {h.oldValue} → {h.newValue}</span>
                            )}
                          </span>
                          <span className="text-[10px] text-muted-foreground shrink-0">
                            {new Date(h.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        {h.detail && <p className="text-xs text-muted-foreground mt-0.5">{h.detail}</p>}
                        {h.authorName && <p className="text-[10px] text-muted-foreground/60 mt-0.5">{h.authorName}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-border shrink-0">
          {!isNew ? (
            <button
              onClick={handleDelete}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors border border-transparent hover:border-rose-200"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Excluir
            </button>
          ) : (
            <div />
          )}

          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-md border border-border text-xs text-muted-foreground hover:bg-muted transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50 hover:bg-primary/90 transition-colors"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {isNew ? 'Adicionar' : 'Salvar'}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
