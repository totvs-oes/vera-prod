import { useState, useEffect, useRef } from 'react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import {
  PipelineCard, PipelineColumn, PipelineHistoryEntry, PipelineClient,
  Temperature, Priority, Technology,
  ACTION_LABELS, emptyCard, calcScore,
} from '@/types/pipeline';
import {
  apiGetPipelineHistory, apiAddPipelineHistory, apiDeletePipelineHistory,
  apiSearchClients, apiLookupCNPJ, apiGetClient, apiGetClientEstimates, apiGetLookup, apiGetUsers,
  ClientContact, LookupItem, PlatformUser,
} from '@/lib/api';
import { calculateRPA } from '@/lib/rpa-calculator';
import { calculateAI } from '@/lib/ai-calculator';
import { MonthPicker } from '@/components/pipeline/MonthPicker';
import { LookupComboboxField } from '@/components/LookupComboboxField';
import { usePipeline } from '@/context/PipelineContext';
import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';
import { Loader2, Trash2, Save, History, Plus, Lock, Search, ChevronDown, Check, CalendarIcon, X, Users, Bot, BrainCircuit, ExternalLink } from 'lucide-react';

interface Props {
  card: PipelineCard | null;
  defaultColumnId?: string;
  onClose: () => void;
  onCreated?: (clientName: string, clientId: string | null) => void;
}

// ── sub-components ────────────────────────────────────────────────────────────

const TEMP_OPTIONS: { value: Temperature; label: string; dot: string }[] = [
  { value: 'quente', label: 'Quente', dot: 'bg-red-500' },
  { value: 'morno', label: 'Morno', dot: 'bg-amber-400' },
  { value: 'frio', label: 'Frio', dot: 'bg-blue-400' },
];

const PRIORITY_OPTIONS: { value: Priority; label: string; active: string }[] = [
  { value: 'alta', label: 'Alta', active: 'bg-red-100 text-red-700 border-red-200' },
  { value: 'media', label: 'Média', active: 'bg-amber-100 text-amber-700 border-amber-200' },
  { value: 'baixa', label: 'Baixa', active: 'bg-slate-100 text-slate-600 border-slate-200' },
];

const TECH_OPTIONS: { value: Technology; label: string; active: string }[] = [
  { value: 'IA', label: 'IA', active: 'bg-purple-100 text-purple-700 border-purple-200' },
];

const SCORE_DIMS: { key: keyof PipelineCard; label: string }[] = [
  { key: 'scoreFinancial', label: 'Potencial financeiro' },
  { key: 'scoreConversion', label: 'Prob. conversão' },
  { key: 'scoreUrgency', label: 'Urgência' },
];

const inputCls = 'w-full h-8 rounded-md border border-border bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-muted/50';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">{label}</label>
      {children}
    </div>
  );
}

function CollapsibleSection({ label, children, defaultOpen = true }: {
  label: string; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 w-full pt-1 group"
      >
        <span className="text-[10px] font-bold uppercase tracking-widest text-foreground whitespace-nowrap">{label}</span>
        <div className="flex-1 h-px bg-border" />
        <ChevronDown className={cn('w-3.5 h-3.5 text-muted-foreground/50 transition-transform shrink-0', !open && '-rotate-90')} />
      </button>
      {open && <div className="space-y-4 pt-3">{children}</div>}
    </div>
  );
}

// Combobox para status (colunas do kanban)
function StatusCombobox({ value, onChange, columns, disabled }: {
  value: string; onChange: (v: string) => void; columns: PipelineColumn[]; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  const filtered = columns.filter(c =>
    !query || c.name.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <input
          className={cn(inputCls, 'pr-8')}
          value={open ? query : value}
          placeholder="Selecionar ou digitar..."
          disabled={disabled}
          onFocus={() => { if (!disabled) { setOpen(true); setQuery(''); } }}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && query.trim()) {
              onChange(query.trim());
              setOpen(false);
            }
            if (e.key === 'Escape') setOpen(false);
          }}
        />
        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
      </div>
      {open && (
        <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-md shadow-lg max-h-48 overflow-y-auto">
          {filtered.map(c => (
            <button
              key={c.id}
              type="button"
              onMouseDown={() => { onChange(c.name); setOpen(false); }}
              className={cn(
                'w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-muted transition-colors',
                value === c.name && 'font-medium text-primary'
              )}
            >
              <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
              {c.name}
              {value === c.name && <Check className="w-3.5 h-3.5 ml-auto text-primary" />}
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="px-3 py-2 text-xs text-muted-foreground">Nenhuma opção encontrada</p>
          )}
        </div>
      )}
    </div>
  );
}

// Combobox para cliente
function ClientCombobox({ value, clientName, onChange, onNameChange }: {
  value: string | null;
  clientName: string;
  onChange: (id: string | null, name: string, cnpj?: string | null) => void;
  onNameChange: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [clients, setClients] = useState<PipelineClient[]>([]);
  const [searching, setSearching] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      setSearching(true);
      try { setClients(await apiSearchClients(query)); } catch { } finally { setSearching(false); }
    }, 200);
    return () => clearTimeout(t);
  }, [query, open]);

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <input
          className={cn(inputCls, 'pr-8')}
          value={open ? query : clientName}
          placeholder="Buscar cliente pelo nome..."
          onFocus={() => { setOpen(true); setQuery(''); }}
          onChange={e => { setQuery(e.target.value); onNameChange(e.target.value); }}
          onKeyDown={e => e.key === 'Escape' && setOpen(false)}
        />
        {searching
          ? <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground animate-spin" />
          : <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
        }
      </div>
      {open && (
        <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-md shadow-lg max-h-48 overflow-y-auto">
          {clients.map(c => (
            <button
              key={c.id}
              type="button"
              onMouseDown={() => { onChange(c.id, c.name, c.cnpj); setOpen(false); }}
              className={cn(
                'w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-muted transition-colors',
                value === c.id && 'font-medium text-primary'
              )}
            >
              <span className="flex-1 truncate">{c.name}</span>
              {c.cnpj && <span className="text-[10px] text-muted-foreground shrink-0">{c.cnpj}</span>}
              {value === c.id && <Check className="w-3.5 h-3.5 ml-1 text-primary shrink-0" />}
            </button>
          ))}
          {!searching && clients.length === 0 && (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              {query ? 'Nenhum cliente encontrado' : 'Digite para buscar'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// Formata valor BRL enquanto digita
function CurrencyInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [display, setDisplay] = useState(value > 0 ? value.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    const num = raw ? Number(raw) / 100 : 0;
    onChange(num);
    setDisplay(raw ? num.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '');
  };

  return (
    <div className="relative">
      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground pointer-events-none">R$</span>
      <input
        className={cn(inputCls, 'pl-8')}
        value={display}
        onChange={handleChange}
        placeholder="0,00"
        inputMode="numeric"
      />
    </div>
  );
}

// ── main component ────────────────────────────────────────────────────────────

export function CardDetailModal({ card, defaultColumnId, onClose, onCreated }: Props) {
  const { columns, cards, createCard, updateCard, deleteCard } = usePipeline();
  const { user, can } = useAuth();
  const navigate = useNavigate();
  const isNew = !card;
  const isAdmin = user?.role === 'admin';
  const canEdit = isNew || isAdmin || can('pipeline', 'edit');
  const isReadOnly = !canEdit;
  const canDeleteCard = isAdmin || can('pipeline', 'delete');
  // Histórico: quem tem 'excluir' no Pipeline ou o próprio autor do registro (igual ao servidor).
  const canDeleteHistory = (h: { createdBy?: string | null }) =>
    canDeleteCard || (!!h.createdBy && h.createdBy === user?.id);

  const defaultResponsible = user?.email?.toLowerCase() ?? '';

  const [form, setForm] = useState<Omit<PipelineCard, 'id' | 'createdAt' | 'updatedAt'>>(() => {
    const base = card ?? emptyCard(defaultColumnId ?? columns[0]?.id ?? '');
    return { ...base, responsible: base.responsible || defaultResponsible };
  });

  // Track original values to highlight changed fields in red
  const [originalForm, setOriginalForm] = useState<Omit<PipelineCard, 'id' | 'createdAt' | 'updatedAt'>>(() => {
    const base = card ?? emptyCard(defaultColumnId ?? columns[0]?.id ?? '');
    return { ...base, responsible: base.responsible || defaultResponsible };
  });
  const [originalNomeFantasia, setOriginalNomeFantasia] = useState(card?.nomeFantasia ?? '');

  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'info' | 'score' | 'contatos' | 'history' | 'dimensionamentos'>('info');
  const [history, setHistory] = useState<PipelineHistoryEntry[]>([]);
  const [histLoading, setHistLoading] = useState(false);
  const [estimates, setEstimates] = useState<any[]>([]);
  const [estimatesLoading, setEstimatesLoading] = useState(false);
  const [contactNote, setContactNote] = useState('');
  const [pendingHistory, setPendingHistory] = useState<string[]>([]);
  const [pendingMeetings, setPendingMeetings] = useState<{ date: string; comment: string }[]>([]);
  const [meetingPickerDate, setMeetingPickerDate] = useState<string | null>(null);
  const [meetingComment, setMeetingComment] = useState('');

  // When isNew and user picks a client that already has a card
  const [existingCardId, setExistingCardId] = useState<string | null>(null);

  // CNPJ lookup
  const [cnpj, setCnpj] = useState('');
  const [cnpjLoading, setCnpjLoading] = useState(false);
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [segmento, setSegmento] = useState('');
  const [segmentoOptions, setSegmentoOptions] = useState<LookupItem[]>([]);
  const [motivoOptions, setMotivoOptions] = useState<LookupItem[]>([]);
  const [platformUsers, setPlatformUsers] = useState<PlatformUser[]>([]);

  // Contacts
  const [contacts, setContacts] = useState<ClientContact[]>([]);
  const [contactForm, setContactForm] = useState<ClientContact>({ nome: '', email: '', area: '' });

  // Viability dialog
  const [viabilityDialog, setViabilityDialog] = useState(false);
  const [savedInfo, setSavedInfo] = useState<{ name: string; technology: Technology } | null>(null);

  useEffect(() => {
    apiGetLookup('segmento').then(setSegmentoOptions).catch(() => {});
    apiGetLookup('motivo_resultado').then(setMotivoOptions).catch(() => {});
    apiGetUsers().then(setPlatformUsers).catch(() => {});
  }, []);

  useEffect(() => {
    const base = card ?? emptyCard(defaultColumnId ?? columns[0]?.id ?? '');
    const resolved = { ...base, responsible: base.responsible || defaultResponsible };
    setForm(resolved);
    setOriginalForm(resolved);
    setOriginalNomeFantasia(card?.nomeFantasia ?? '');
    setTab('info');
    setHistory([]);
    setPendingHistory([]);
    setCnpj('');
    setNomeFantasia(card?.nomeFantasia ?? '');
    setSegmento('');
    setContacts([]);
    setContactForm({ nome: '', email: '', area: '' });
    setExistingCardId(null);
    setPendingMeetings([]);
    setMeetingPickerDate(null);
    setMeetingComment('');
  }, [card, defaultColumnId]);

  // Load contacts when editing existing card
  useEffect(() => {
    if (!isNew && card?.clientId) {
      apiGetClient(card.clientId)
        .then(c => {
          setContacts(c.contacts ?? []);
          if (c.nomeFantasia) {
            setNomeFantasia(c.nomeFantasia);
            setOriginalNomeFantasia(c.nomeFantasia);
          }
          if (c.segmento) setSegmento(c.segmento);
        })
        .catch(() => {});
    }
  }, [card]);

  useEffect(() => {
    if (card) {
      setHistLoading(true);
      apiGetPipelineHistory(card.id)
        .then(setHistory)
        .catch(() => toast.error('Erro ao carregar histórico'))
        .finally(() => setHistLoading(false));
    }
  }, [card]);

  useEffect(() => {
    if (tab === 'dimensionamentos' && card?.clientId) {
      setEstimatesLoading(true);
      apiGetClientEstimates(card.clientId)
        .then(setEstimates)
        .catch(() => toast.error('Erro ao carregar dimensionamentos'))
        .finally(() => setEstimatesLoading(false));
    }
  }, [tab, card]);

  const set = <K extends keyof typeof form>(key: K, value: typeof form[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  // Returns true if field differs from what was originally loaded — only meaningful when editing
  const isChanged = (key: keyof typeof form) =>
    !isNew && form[key] !== originalForm[key];
  const nfChanged = !isNew && nomeFantasia !== originalNomeFantasia;

  const score = calcScore({ ...form, id: '', createdAt: '', updatedAt: '' } as PipelineCard);

  // Format CNPJ mask
  const formatCNPJ = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 14);
    return d
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  };

  const handleCNPJLookup = async () => {
    const digits = cnpj.replace(/\D/g, '');
    if (digits.length !== 14) { toast.error('CNPJ deve ter 14 dígitos'); return; }
    setCnpjLoading(true);
    try {
      const data = await apiLookupCNPJ(digits);
      const clientId = data.id ?? null;
      const clientName = data.razaoSocial ?? data.name ?? '';
      const fantasia = data.nomeFantasia ?? '';
      setForm(prev => ({ ...prev, clientId, clientName: clientName || prev.clientName }));
      if (fantasia) setNomeFantasia(fantasia);
      // If client found in DB, check for existing card and load contacts
      if (clientId) {
        const existingCard = cards.find(c => c.clientId === clientId);
        if (existingCard) {
          setExistingCardId(existingCard.id);
          setForm({ ...existingCard, responsible: existingCard.responsible || defaultResponsible });
          setNomeFantasia(existingCard.nomeFantasia ?? fantasia);
        }
        apiGetClient(clientId).then(c => {
          setContacts(c.contacts ?? []);
          if (c.nomeFantasia) setNomeFantasia(c.nomeFantasia);
        }).catch(() => {});
        toast.success(`Cliente encontrado: ${clientName}${existingCard ? ' — card existente carregado' : ''}`);
      } else {
        toast.success(`Razão social: ${clientName} — selecione o cliente na lista ou salve assim`);
      }
    } catch (err: any) {
      toast.error(err?.message ?? 'CNPJ não encontrado');
    } finally {
      setCnpjLoading(false);
    }
  };

  // Contacts handlers
  const handleAddContact = () => {
    if (!contactForm.nome.trim()) { toast.error('Nome do contato é obrigatório'); return; }
    setContacts(prev => [...prev, { ...contactForm }]);
    setContactForm({ nome: '', email: '', area: '' });
  };

  const handleRemoveContact = (i: number) => {
    setContacts(prev => prev.filter((_, j) => j !== i));
  };

  const handleAddMeetingDate = () => {
    if (!meetingPickerDate) return;
    if (pendingMeetings.some(m => m.date === meetingPickerDate)) { toast.error('Data já adicionada'); return; }
    const entry = { date: meetingPickerDate, comment: meetingComment.trim() };
    const sorted = [...pendingMeetings, entry].sort((a, b) => a.date.localeCompare(b.date));
    setPendingMeetings(sorted);
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = sorted.filter(m => m.date >= today);
    set('lastContactAt', (upcoming[0] ?? sorted[sorted.length - 1]).date);
    setMeetingPickerDate(null);
    setMeetingComment('');
  };

  const handleRemovePendingMeeting = (date: string) => {
    const newList = pendingMeetings.filter(m => m.date !== date);
    setPendingMeetings(newList);
    if (newList.length > 0) {
      const today = new Date().toISOString().slice(0, 10);
      const upcoming = newList.filter(m => m.date >= today);
      set('lastContactAt', (upcoming[0] ?? newList[newList.length - 1]).date);
    } else {
      set('lastContactAt', originalForm.lastContactAt);
    }
  };

  const handleSave = async () => {
    if (!form.clientName.trim()) { toast.error('Nome do cliente é obrigatório'); return; }
    setSaving(true);
    try {
      const cnpjDigits = cnpj.replace(/\D/g, '') || undefined;
      const payload = {
        ...form,
        cnpj: cnpjDigits,
        nomeFantasia: nomeFantasia.trim() || undefined,
        segmento: segmento.trim() || undefined,
        contacts: contacts.length > 0 ? contacts : undefined,
      };
      if (isNew && existingCardId) {
        // Client already has a card — update it instead of creating a duplicate
        const updated = await updateCard(existingCardId, payload);
        if (updated) {
          toast.success('Card atualizado');
          if (onCreated) {
            // Contexto externo (ex: calculadora) — devolve nome + id do cliente para vincular
            onCreated(form.clientName, updated.clientId ?? null);
          }
          onClose();
        }
      } else if (isNew) {
        const created = await createCard(payload);
        if (created) {
          toast.success('Cliente adicionado ao pipeline');
          if (onCreated) {
            // Chamado de contexto externo (ex: calculadora) — retorna nome + id e fecha
            onCreated(form.clientName, created.clientId ?? null);
            onClose();
          } else {
            setSavedInfo({ name: form.clientName, technology: form.technology });
            setViabilityDialog(true);
          }
        }
      } else {
        const updated = await updateCard(card.id, payload);
        if (updated) {
          const historyEntries: { action: string; detail: string }[] = [];

          for (const { date, comment } of pendingMeetings) {
            const base = `Reunião agendada em ${format(parseISO(date), 'dd/MM/yyyy')}`;
            historyEntries.push({ action: 'meeting', detail: comment ? `${base} — ${comment}` : base });
          }

          for (const note of pendingHistory) {
            historyEntries.push({ action: 'contact', detail: note });
          }

          for (const entry of historyEntries) {
            await apiAddPipelineHistory(card.id, entry);
          }

          toast.success('Card atualizado');
          onClose();
        }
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

  const handleAddHistoryNote = () => {
    if (!contactNote.trim()) return;
    setPendingHistory(prev => [...prev, contactNote.trim()]);
    setContactNote('');
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await apiDeletePipelineHistory(id);
      setHistory(prev => prev.filter(h => h.id !== id));
    } catch {
      toast.error('Erro ao excluir histórico');
    }
  };

  const handleViabilityYes = () => {
    if (!savedInfo) return;
    setViabilityDialog(false);
    onClose();
    navigate('/calculadora', {
      state: {
        prefillClient: {
          name: savedInfo.name,
          technology: savedInfo.technology,
        },
      },
    });
  };

  const handleViabilityNo = () => {
    setViabilityDialog(false);
    onClose();
  };

  const colLabel = columns.find(c => c.id === form.columnId)?.name ?? '';

  const tabs = (['info', 'score', 'contatos', 'dimensionamentos', 'history'] as const)
    .filter(t => !(isNew && (t === 'history' || t === 'dimensionamentos')))
    .filter(t => !(t === 'dimensionamentos' && !card?.clientId));

  const TAB_LABEL: Record<string, string> = {
    info: 'Informações',
    score: 'Pontuação',
    contatos: 'Contatos',
    dimensionamentos: 'Dimensionamentos',
    history: 'Histórico',
  };

  return (
    <>
      <Dialog open onOpenChange={v => !v && onClose()}>
        <DialogContent className="max-w-2xl flex flex-col p-0 gap-0" style={{ maxHeight: '90vh' }}>
          <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
            <DialogTitle className="text-base">
              {isNew
                ? (existingCardId ? `Editar Card — ${form.clientName}` : (form.clientId ? 'Novo card' : 'Novo cliente'))
                : form.clientName || 'Editar card'
              }
            </DialogTitle>
            {!isNew && colLabel && <p className="text-xs text-muted-foreground">{colLabel}</p>}
          </DialogHeader>

          {/* Tabs */}
          <div className="flex border-b border-border px-5 shrink-0">
            {tabs.map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  'px-3 py-2 text-xs font-medium border-b-2 -mb-px transition-colors',
                  tab === t ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                {TAB_LABEL[t]}
                {t === 'contatos' && contacts.length > 0 && (
                  <span className="ml-1.5 text-[10px] bg-primary/10 text-primary px-1 rounded-full">{contacts.length}</span>
                )}
                {t === 'dimensionamentos' && estimates.length > 0 && (
                  <span className="ml-1.5 text-[10px] bg-primary/10 text-primary px-1 rounded-full">{estimates.length}</span>
                )}
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">

            {/* ── aba informações ── */}
            {tab === 'info' && (
              <>
                <CollapsibleSection label="Dados do Cliente">
                  {isNew && (
                    <Field label="CNPJ (opcional)">
                      <div className="flex gap-2">
                        <input
                          className={cn(inputCls, 'flex-1')}
                          value={cnpj}
                          onChange={e => setCnpj(formatCNPJ(e.target.value))}
                          placeholder="XX.XXX.XXX/XXXX-XX"
                          onKeyDown={e => e.key === 'Enter' && handleCNPJLookup()}
                        />
                        <button
                          type="button"
                          onClick={handleCNPJLookup}
                          disabled={cnpjLoading || cnpj.replace(/\D/g, '').length !== 14}
                          className="flex items-center gap-1.5 px-3 h-8 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
                        >
                          {cnpjLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                          Buscar
                        </button>
                      </div>
                    </Field>
                  )}

                  <Field label="Cliente *">
                    {isNew ? (
                      <>
                        <ClientCombobox
                          value={form.clientId}
                          clientName={form.clientName}
                          onChange={(id, name, clientCnpj) => {
                            setForm(prev => ({ ...prev, clientId: id, clientName: name }));
                            if (clientCnpj) setCnpj(formatCNPJ(clientCnpj));
                            if (id) {
                              const existingCard = cards.find(c => c.clientId === id);
                              if (existingCard) {
                                setExistingCardId(existingCard.id);
                                setForm(prev => ({
                                  ...existingCard,
                                  responsible: existingCard.responsible || defaultResponsible,
                                }));
                                setNomeFantasia(existingCard.nomeFantasia ?? '');
                              } else {
                                setExistingCardId(null);
                              }
                              apiGetClient(id).then(c => {
                                if (c.nomeFantasia) setNomeFantasia(c.nomeFantasia);
                                if (c.segmento) setSegmento(c.segmento);
                                setContacts(c.contacts ?? []);
                              }).catch(() => {});
                            } else {
                              setExistingCardId(null);
                            }
                          }}
                          onNameChange={name => setForm(prev => ({ ...prev, clientName: name, clientId: null }))}
                        />
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Se o cliente já existir, o card será vinculado a ele — nenhum cadastro duplicado será criado.
                        </p>
                      </>
                    ) : (
                      <input
                        className={cn(inputCls, 'bg-muted/50 text-muted-foreground cursor-not-allowed')}
                        value={form.clientName}
                        readOnly
                        tabIndex={-1}
                      />
                    )}
                  </Field>

                  <Field label="Nome Fantasia">
                    <input
                      className={cn(inputCls, nfChanged && 'text-red-500')}
                      value={nomeFantasia}
                      onChange={e => setNomeFantasia(e.target.value)}
                      placeholder="Nome fantasia (opcional)"
                      disabled={isReadOnly}
                    />
                  </Field>

                  <Field label="Segmento">
                    <select
                      className={cn(inputCls, 'bg-background')}
                      value={segmento}
                      onChange={e => setSegmento(e.target.value)}
                      disabled={isReadOnly}
                    >
                      <option value="">— Selecionar —</option>
                      {segmentoOptions.map(s => (
                        <option key={s.id} value={s.label}>{s.label}</option>
                      ))}
                    </select>
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Cliente no T-Cloud">
                      <select
                        className={cn(inputCls, 'bg-background', isChanged('clienteTCloud') && 'text-red-500')}
                        value={form.clienteTCloud === null ? '' : form.clienteTCloud ? 'sim' : 'nao'}
                        onChange={e => set('clienteTCloud', e.target.value === '' ? null : e.target.value === 'sim')}
                        disabled={isReadOnly}
                      >
                        <option value="">— Selecionar —</option>
                        <option value="sim">Sim</option>
                        <option value="nao">Não</option>
                      </select>
                    </Field>
                    <Field label="Código T">
                      <input
                        className={cn(inputCls, isChanged('codigoT') && 'text-red-500')}
                        value={form.codigoT}
                        onChange={e => set('codigoT', e.target.value)}
                        placeholder="Ex: T-1234"
                        disabled={isReadOnly}
                      />
                    </Field>
                  </div>

                  <div className={cn("grid gap-3", form.clienteUnidade === true ? "grid-cols-2" : "grid-cols-1")}>
                    <Field label="Cliente é de unidade?">
                      <select
                        className={cn(inputCls, 'bg-background', isChanged('clienteUnidade') && 'text-red-500')}
                        value={form.clienteUnidade === null ? '' : form.clienteUnidade ? 'sim' : 'nao'}
                        onChange={e => {
                          const next = e.target.value === '' ? null : e.target.value === 'sim';
                          setForm(prev => ({ ...prev, clienteUnidade: next, ...(next !== true ? { unidadeNome: '' } : {}) }));
                        }}
                        disabled={isReadOnly}
                      >
                        <option value="">— Selecionar —</option>
                        <option value="sim">Sim</option>
                        <option value="nao">Não</option>
                      </select>
                    </Field>

                    {form.clienteUnidade === true && (
                      <Field label="Unidade">
                        <LookupComboboxField
                          type="unidade"
                          value={form.unidadeNome}
                          onChange={(name) => set('unidadeNome', name)}
                          placeholder="Buscar ou selecionar unidade..."
                          disabled={isReadOnly}
                        />
                      </Field>
                    )}
                  </div>
                </CollapsibleSection>

                <CollapsibleSection label="Equipe">
                  <Field label="Responsável">
                    <input
                      className={cn(inputCls, 'bg-muted/50 text-muted-foreground cursor-not-allowed')}
                      value={form.responsible}
                      readOnly
                      tabIndex={-1}
                    />
                  </Field>

                  <Field label="Responsável V.E.R.A">
                    <select
                      className={cn(inputCls, 'bg-background', isChanged('fastAssessmentResponsible') && 'text-red-500')}
                      value={form.fastAssessmentResponsible}
                      onChange={e => set('fastAssessmentResponsible', e.target.value)}
                      disabled={isReadOnly}
                    >
                      <option value="">— Selecionar —</option>
                      {platformUsers.map(u => (
                        <option key={u.id} value={u.email}>{u.name} ({u.email})</option>
                      ))}
                    </select>
                  </Field>
                </CollapsibleSection>

                <CollapsibleSection label="Comercial">
                  <Field label="Status atual">
                    <StatusCombobox
                      disabled={isReadOnly}
                      value={form.currentStatus}
                      onChange={v => {
                        const matchedCol = columns.find(c => c.name === v);
                        setForm(prev => ({
                          ...prev,
                          currentStatus: v,
                          ...(matchedCol ? { columnId: matchedCol.id } : {}),
                        }));
                      }}
                      columns={columns}
                    />
                  </Field>

                  <Field label="Temperatura">
                    <div className="flex gap-2">
                      {TEMP_OPTIONS.map(opt => (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={isReadOnly}
                          onClick={() => set('temperature', opt.value)}
                          className={cn(
                            'flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors',
                            form.temperature === opt.value
                              ? isChanged('temperature')
                                ? 'border-red-400 bg-primary/10 text-red-500'
                                : 'border-primary bg-primary/10 text-primary'
                              : 'border-border text-muted-foreground hover:border-muted-foreground'
                          )}
                        >
                          <div className={cn('w-2 h-2 rounded-full', opt.dot)} />
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Prioridade">
                      <div className="flex gap-1.5">
                        {PRIORITY_OPTIONS.map(opt => (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={isReadOnly}
                            onClick={() => set('priority', opt.value)}
                            className={cn(
                              'flex-1 py-1.5 rounded-md border text-xs font-medium transition-all',
                              form.priority === opt.value
                                ? isChanged('priority')
                                  ? 'border-red-400 bg-red-50 text-red-500'
                                  : opt.active
                                : 'border-border text-muted-foreground hover:border-muted-foreground'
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
                            type="button"
                            disabled={isReadOnly}
                            onClick={() => set('technology', opt.value)}
                            className={cn(
                              'flex-1 py-1.5 rounded-md border text-xs font-medium transition-all',
                              form.technology === opt.value
                                ? isChanged('technology')
                                  ? 'border-red-400 bg-red-50 text-red-500'
                                  : opt.active
                                : 'border-border text-muted-foreground hover:border-muted-foreground'
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </Field>
                  </div>

                  <Field label="Data provável de venda">
                    <MonthPicker
                      value={form.probableSaleDate ? form.probableSaleDate.slice(0, 7) : null}
                      onChange={v => set('probableSaleDate', v ? `${v}-01` : null)}
                      triggerClassName={isChanged('probableSaleDate') ? 'text-red-500' : undefined}
                      disabled={isReadOnly}
                    />
                  </Field>
                </CollapsibleSection>

                <CollapsibleSection label="Acompanhamento">
                  <Field label="Reuniões Agendadas">
                    {/* Date + comment row */}
                    <div className="flex gap-2">
                      <Popover>
                        <PopoverTrigger asChild>
                          <button
                            type="button"
                            disabled={isReadOnly}
                            className={cn(
                              inputCls,
                              'flex items-center gap-2 text-left w-40 shrink-0',
                              !meetingPickerDate && 'text-muted-foreground',
                            )}
                          >
                            <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
                            {meetingPickerDate
                              ? format(parseISO(meetingPickerDate), 'dd/MM/yyyy')
                              : 'Data…'}
                          </button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            locale={ptBR}
                            selected={meetingPickerDate ? parseISO(meetingPickerDate) : undefined}
                            onSelect={date => setMeetingPickerDate(date ? format(date, 'yyyy-MM-dd') : null)}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <input
                        className={cn(inputCls, 'flex-1')}
                        value={meetingComment}
                        onChange={e => setMeetingComment(e.target.value)}
                        placeholder="Comentário (opcional)"
                        disabled={isReadOnly}
                        onKeyDown={e => e.key === 'Enter' && handleAddMeetingDate()}
                      />
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={handleAddMeetingDate}
                          disabled={!meetingPickerDate}
                          className="flex items-center gap-1.5 px-3 h-8 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50 transition-colors shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar
                        </button>
                      )}
                    </div>

                    {/* Combined list: pending + saved */}
                    {(pendingMeetings.length > 0 || history.filter(h => h.action === 'meeting').length > 0) && (
                      <div className="mt-2 rounded-md border border-border divide-y divide-border overflow-hidden">
                        {pendingMeetings.map(({ date, comment }) => (
                          <div key={`p-${date}`} className="flex items-center justify-between px-3 py-1.5 bg-amber-50/60 dark:bg-amber-950/20">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                              <span className="text-xs text-foreground shrink-0">{format(parseISO(date), 'dd/MM/yyyy')}</span>
                              {comment && <span className="text-xs text-muted-foreground truncate">— {comment}</span>}
                              <span className="text-[10px] text-amber-500 italic shrink-0">pendente</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemovePendingMeeting(date)}
                              className="p-1 rounded text-muted-foreground hover:text-rose-500 transition-colors shrink-0"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                        {history.filter(h => h.action === 'meeting').map(h => {
                          const dateMatch = h.detail?.match(/(\d{2}\/\d{2}\/\d{4})/);
                          const dateLabel = dateMatch ? dateMatch[1] : format(parseISO(h.createdAt.slice(0, 10)), 'dd/MM/yyyy');
                          const commentPart = h.detail?.split(' — ').slice(1).join(' — ') ?? '';
                          return (
                            <div key={h.id} className="flex items-center justify-between px-3 py-1.5 group">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                                <span className="text-xs text-foreground shrink-0">{dateLabel}</span>
                                {commentPart && <span className="text-xs text-muted-foreground truncate">— {commentPart}</span>}
                              </div>
                              {canDeleteHistory(h) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteHistory(h.id)}
                                  className="opacity-0 group-hover:opacity-100 p-1 rounded text-muted-foreground hover:text-rose-500 transition-all shrink-0"
                                  title="Remover"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Field>

                  <Field label="Próximo passo">
                    <textarea
                      rows={2}
                      className={cn(
                        'w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-muted/50',
                        isChanged('nextStep') ? 'text-red-500' : 'text-foreground'
                      )}
                      value={form.nextStep}
                      onChange={e => set('nextStep', e.target.value)}
                      placeholder="O que precisa acontecer a seguir..."
                      disabled={isReadOnly}
                    />
                  </Field>

                  <Field label="Notas internas">
                    <textarea
                      rows={3}
                      className={cn(
                        'w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-muted/50',
                        isChanged('notes') ? 'text-red-500' : 'text-foreground'
                      )}
                      value={form.notes}
                      onChange={e => set('notes', e.target.value)}
                      placeholder="Informações internas, contexto, observações..."
                      disabled={isReadOnly}
                    />
                  </Field>

                  <div className="flex items-start gap-3 p-3 rounded-lg border border-border bg-muted/30">
                    <input
                      type="checkbox"
                      id="blocked"
                      checked={form.blocked}
                      onChange={e => set('blocked', e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-rose-500 disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={isReadOnly}
                    />
                    <div className="flex-1">
                      <label htmlFor="blocked" className="flex items-center gap-1.5 text-sm font-medium text-foreground cursor-pointer">
                        <Lock className="w-3.5 h-3.5 text-rose-500" />
                        Travado / bloqueio identificado
                      </label>
                      {form.blocked && (
                        <textarea
                          rows={2}
                          className={cn(
                            'mt-2 w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-muted/50',
                            isChanged('blockedReason') ? 'text-red-500' : 'text-foreground'
                          )}
                          value={form.blockedReason}
                          onChange={e => set('blockedReason', e.target.value)}
                          placeholder="Descreva o bloqueio..."
                          disabled={isReadOnly}
                        />
                      )}
                    </div>
                  </div>
                </CollapsibleSection>

                <CollapsibleSection label="Resultado">
                  <Field label="Motivo de Vitória / Perda">
                    <select
                      className={cn(inputCls, 'bg-background', isChanged('winReason') && 'text-red-500')}
                      value={form.winReason}
                      onChange={e => set('winReason', e.target.value)}
                      disabled={isReadOnly}
                    >
                      <option value="">— Selecionar —</option>
                      {motivoOptions.map(o => (
                        <option key={o.id} value={o.label}>{o.label}</option>
                      ))}
                    </select>
                  </Field>
                </CollapsibleSection>
              </>
            )}

            {/* ── aba pontuação ── */}
            {tab === 'score' && (
              <>
                <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-muted/30">
                  <div className="text-center">
                    <p className="text-3xl font-bold text-foreground">{score}</p>
                    <p className="text-[11px] text-muted-foreground">/ 100</p>
                  </div>
                  <div className="flex-1">
                    <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={cn('h-full rounded-full transition-all', score >= 70 ? 'bg-emerald-500' : score >= 40 ? 'bg-amber-400' : 'bg-rose-400')}
                        style={{ width: `${score}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1.5">
                      {score >= 70 ? 'Alta prioridade — cliente quente' : score >= 40 ? 'Prioridade média — manter engajamento' : 'Baixa prioridade — atenção necessária'}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">Avalie cada dimensão de 1 (baixo) a 5 (alto). O score total é a média × 20.</p>

                <div className="space-y-4">
                  {SCORE_DIMS.map(dim => {
                    const val = form[dim.key] as number;
                    return (
                      <div key={dim.key as string}>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-medium text-foreground">{dim.label}</span>
                          <span className="text-xs text-muted-foreground">{val}/5</span>
                        </div>
                        <div className="flex gap-2">
                          {[1, 2, 3, 4, 5].map(n => (
                            <button
                              key={n}
                              type="button"
                              disabled={isReadOnly}
                              onClick={() => set(dim.key as keyof typeof form, n as any)}
                              className={cn(
                                'flex-1 h-8 rounded-md border text-xs font-bold transition-colors',
                                val >= n ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted text-muted-foreground border-border hover:border-primary/50'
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

            {/* ── aba contatos ── */}
            {tab === 'contatos' && (
              <>
                {/* Form para adicionar contato */}
                {!isReadOnly && <div className="space-y-3 p-4 rounded-lg border border-border bg-muted/20">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Adicionar contato</p>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-muted-foreground mb-1">Nome *</label>
                      <input
                        className={inputCls}
                        value={contactForm.nome}
                        onChange={e => setContactForm(p => ({ ...p, nome: e.target.value }))}
                        placeholder="Nome completo"
                        onKeyDown={e => e.key === 'Enter' && handleAddContact()}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted-foreground mb-1">E-mail</label>
                      <input
                        className={inputCls}
                        value={contactForm.email}
                        onChange={e => setContactForm(p => ({ ...p, email: e.target.value }))}
                        placeholder="email@empresa.com"
                        type="email"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted-foreground mb-1">Área</label>
                      <input
                        className={inputCls}
                        value={contactForm.area}
                        onChange={e => setContactForm(p => ({ ...p, area: e.target.value }))}
                        placeholder="TI, Operações..."
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddContact}
                    className="flex items-center gap-1.5 px-3 h-8 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar contato
                  </button>
                </div>}

                {/* Lista de contatos */}
                {contacts.length === 0 ? (
                  <div className="text-center py-8 text-sm text-muted-foreground">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    Nenhum contato cadastrado
                  </div>
                ) : (
                  <div className="space-y-2">
                    {contacts.map((c, i) => (
                      <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-md border border-border bg-background group">
                        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <span className="text-[11px] font-semibold text-primary">
                            {c.nome.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{c.nome}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {[c.email, c.area].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        {!isReadOnly && (
                          <button
                            type="button"
                            onClick={() => handleRemoveContact(i)}
                            className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-rose-500 transition-all"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* ── aba dimensionamentos ── */}
            {tab === 'dimensionamentos' && (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    Processos dimensionados vinculados a este cliente
                  </p>
                  {estimates.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate('/calculadora', { state: { filterCliente: form.clientName } });
                      }}
                      className="flex items-center gap-1.5 px-3 h-7 rounded-md border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Ver todos no Salvos
                    </button>
                  )}
                </div>

                {estimatesLoading ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                ) : estimates.length === 0 ? (
                  <div className="text-center py-10 text-sm text-muted-foreground">
                    <BrainCircuit className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p>Nenhum dimensionamento encontrado para este cliente.</p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate('/calculadora', { state: { prefillClient: { name: form.clientName, technology: form.technology } } });
                      }}
                      className="mt-2 text-primary underline underline-offset-2 hover:opacity-80 transition-opacity text-xs"
                    >
                      Clique aqui para adicionar um dimensionamento
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {estimates.map(est => {
                      const isAI = est.type === 'ai';
                      // calcular métricas básicas
                      const inputs = {
                        clienteId: est.client_id != null ? String(est.client_id) : null,
                        cliente: est.cliente ?? '',
                        area: est.area ?? '',
                        responsavel: est.responsavel ?? '',
                        nomeAutomacao: est.nome ?? '',
                        nomeAgente: est.nome ?? '',
                        sistemasUtilizados: est.sistemas_utilizados ?? '',
                        passoAPasso: est.passo_a_passo ?? '',
                        linkEspecificacao: est.link_especificacao ?? '',
                        entradaDados: est.entrada_dados ?? '',
                        frequencia: est.frequencia ?? '',
                        volumeTransacoes: Number(est.volume_transacoes ?? 0),
                        tempoMedioTransacao: Number(est.tempo_medio_transacao ?? 0),
                        qtdColaboradores: Number(est.qtd_colaboradores ?? 0),
                        custoTotalMensal: Number(est.custo_total_mensal ?? 0),
                        cargaHorariaDiaria: Number(est.carga_horaria_diaria ?? 0),
                        mediaDiasMes: Number(est.media_dias_mes ?? 0),
                        mediaErrosHumanos: Number(est.media_erros_humanos ?? 0),
                        qtdEtapas: est.qtd_etapas ?? '',
                        dificuldadeDecisoes: est.dificuldade_decisoes ?? '',
                        mediaCasosIncompletos: Number(est.media_casos_incompletos ?? 0),
                        qtdAplicacoes: est.qtd_aplicacoes ?? '',
                        percentualDigital: Number(est.percentual_digital ?? 0),
                        dadosEscaneados: est.dados_escaneados ?? '',
                        documentacao: Number(est.documentacao ?? 0),
                        homologacao: Number(est.homologacao ?? 0),
                        operacaoAssistida: Number(est.operacao_assistida ?? 0),
                        acrescimoHoras: Number(est.acrescimo_horas ?? 0),
                        margemPercentual: Number(est.margem_percentual ?? 15),
                        percentualSustentacao: Number(est.percentual_sustentacao ?? 5),
                        custoMedioRPA: Number(est.custo_medio_rpa ?? 0),
                        custoImplantacao: Number(est.custo_implantacao ?? 0),
                        comentarios: est.comentarios ?? '',
                        // RPA specific
                        decisaoRegras: est.decisao_regras ?? '',
                        mudancaProcesso: est.mudanca_processo ?? '',
                        mudancaSistema: est.mudanca_sistema ?? '',
                        captcha: est.captcha ?? '',
                        picosProcesso: est.picos_processo ?? '',
                        citrixVDI: est.citrix_vdi ?? '',
                        tiposAcoes: est.tipos_acoes ?? [],
                        percentualEstruturado: est.percentual_estruturado ?? '',
                        // AI specific
                        padraoERP: est.padrao_erp ?? '',
                        nivelRaciocinio: est.nivel_raciocinio ?? '',
                        estabilidadeProcesso: est.estabilidade_processo ?? '',
                        estabilidadeSistemas: est.estabilidade_sistemas ?? '',
                        autenticacaoAvancada: est.autenticacao_avancada ?? '',
                        aprendizadoContinuo: est.aprendizado_continuo ?? '',
                        apisIntegrados: est.apis_integrados ?? '',
                        percentualNaoEstruturado: est.percentual_nao_estruturado ?? '',
                      } as any;
                      const res = isAI ? calculateAI(inputs) : calculateRPA(inputs);
                      return (
                        <div key={est.id} className="rounded-lg border border-border bg-card p-3 space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            {isAI
                              ? <BrainCircuit className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                              : <Bot className="w-3.5 h-3.5 text-blue-500 shrink-0" />}
                            <span className="text-sm font-semibold text-foreground flex-1 truncate">{est.nome}</span>
                            <span className={cn(
                              'text-[10px] px-1.5 py-0.5 rounded font-medium',
                              isAI ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                            )}>
                              {isAI ? 'IA' : 'RPA'}
                            </span>
                            <span className={cn(
                              'text-[10px] px-1.5 py-0.5 rounded font-medium',
                              res.viabilidade === 'Viável' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                            )}>
                              {res.viabilidade || '—'}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-muted-foreground">
                            {est.area && <span>{est.area}</span>}
                            {est.responsavel && <span>{est.responsavel}</span>}
                            {est.frequencia && <span>Freq.: {est.frequencia}</span>}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px]">
                            <span className="text-muted-foreground">Horas: <span className="font-semibold text-foreground">{typeof res.propostaHoras === 'number' ? `${res.propostaHoras.toFixed(0)}h` : res.propostaHoras}</span></span>
                            <span className="text-muted-foreground">Payback: <span className="font-semibold text-foreground">{res.paybackEstimado.toFixed(1)} meses</span></span>
                            <span className="text-muted-foreground">ROI: <span className="font-semibold text-foreground">R$ {res.beneficiosAnuais.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}/ano</span></span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* ── aba histórico ── */}
            {tab === 'history' && (
              <>
                {/* Pendentes */}
                {pendingHistory.length > 0 && (
                  <div className="space-y-1">
                    {pendingHistory.map((note, i) => (
                      <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-md bg-amber-50 border border-amber-200">
                        <div className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                        <p className="flex-1 text-xs text-amber-800">{note}</p>
                        <span className="text-[10px] text-amber-500 italic shrink-0">pendente</span>
                        <button
                          type="button"
                          onClick={() => setPendingHistory(prev => prev.filter((_, j) => j !== i))}
                          className="text-amber-400 hover:text-amber-600 transition-colors shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Histórico salvo */}
                {histLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                ) : history.length === 0 && pendingHistory.length === 0 ? (
                  <div className="text-center py-8 text-sm text-muted-foreground">
                    <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    Nenhuma atividade registrada
                  </div>
                ) : (
                  <div className="space-y-0 divide-y divide-border">
                    {history.map(h => {
                      const isUpdate = h.action === 'updated' || h.action === 'moved';
                      return (
                        <div key={h.id} className="flex gap-3 py-3 group">
                          <div className={cn(
                            'w-1.5 h-1.5 rounded-full mt-1.5 shrink-0',
                            h.action === 'moved'    ? 'bg-amber-400' :
                            h.action === 'updated'  ? 'bg-blue-400'  :
                            h.action === 'meeting'  ? 'bg-emerald-400' : 'bg-primary'
                          )} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                {isUpdate && h.detail ? (
                                  <p className="text-xs text-foreground leading-snug">
                                    <span className="font-medium">{h.detail}:</span>{' '}
                                    <span className="text-muted-foreground line-through">{h.oldValue || '—'}</span>
                                    {' → '}
                                    <span>{h.newValue || '—'}</span>
                                  </p>
                                ) : (
                                  <p className="text-xs text-foreground leading-snug">{h.detail}</p>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] text-muted-foreground">
                                  {new Date(h.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                </span>
                                {canDeleteHistory(h) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteHistory(h.id)}
                                  className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-rose-500 transition-all"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                                )}
                              </div>
                            </div>
                            {h.authorName && <p className="text-[10px] text-muted-foreground/60 mt-0.5">{h.authorName}</p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-border shrink-0">
            {!isNew && canDeleteCard ? (
              <button
                type="button"
                onClick={handleDelete}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors border border-transparent hover:border-rose-200"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
            ) : <div />}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-md border border-border text-xs text-muted-foreground hover:bg-muted transition-colors"
              >
                {isReadOnly ? 'Fechar' : 'Cancelar'}
              </button>
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50 hover:bg-primary/90 transition-colors"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  {isNew ? 'Adicionar' : 'Salvar'}
                </button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Viability dialog — shown after creating new card */}
      {viabilityDialog && savedInfo && (
        <Dialog open onOpenChange={() => handleViabilityNo()}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="font-display text-base">Calcular viabilidade?</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Deseja calcular a viabilidade de projetos de automação para{' '}
              <span className="font-semibold text-foreground">{savedInfo.name}</span>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleViabilityNo}
                className="px-4 py-1.5 rounded-md border border-border text-xs text-muted-foreground hover:bg-muted transition-colors"
              >
                Não
              </button>
              <button
                type="button"
                onClick={handleViabilityYes}
                className="px-4 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
              >
                Sim, calcular
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
