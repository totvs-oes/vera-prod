import { useState, useEffect, useRef } from 'react';
import { Search, Plus, Pencil, Trash2, Loader2, X, Users, Check, RefreshCw } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  ClientAdmin, LookupItem,
  apiGetAllClients, apiGetClient,
  apiCreateClient, apiUpdateClient, apiDeleteClient,
  apiGetLookup,
} from '@/lib/api';

// ── helpers ───────────────────────────────────────────────────────────────────

function formatCNPJ(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

function maskCNPJ(raw: string | null) {
  if (!raw) return '—';
  const d = raw.replace(/\D/g, '');
  return formatCNPJ(d);
}

interface Contact { nome: string; email: string; area: string }

interface FormState {
  name: string;
  cnpj: string;
  nomeFantasia: string;
  segmento: string;
  contacts: Contact[];
}

const emptyForm = (): FormState => ({ name: '', cnpj: '', nomeFantasia: '', segmento: '', contacts: [] });

// ── ClientModal ───────────────────────────────────────────────────────────────

function ClientModal({
  client,
  onClose,
  onSaved,
}: {
  client: ClientAdmin | null; // null = create
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !client;
  const [form, setForm] = useState<FormState>(emptyForm);
  const [contactForm, setContactForm] = useState<Contact>({ nome: '', email: '', area: '' });
  const [saving, setSaving] = useState(false);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [segmentos, setSegmentos] = useState<LookupItem[]>([]);

  useEffect(() => {
    apiGetLookup('segmento').then(setSegmentos).catch(() => {});
  }, []);

  // Load contacts when editing
  useEffect(() => {
    if (!client) { setForm(emptyForm()); return; }
    setForm({
      name: client.name,
      cnpj: client.cnpj ? formatCNPJ(client.cnpj) : '',
      nomeFantasia: client.nomeFantasia ?? '',
      segmento: client.segmento ?? '',
      contacts: [],
    });
    setLoadingContacts(true);
    apiGetClient(client.id)
      .then(c => setForm(prev => ({ ...prev, contacts: c.contacts ?? [], segmento: c.segmento ?? prev.segmento })))
      .catch(() => {})
      .finally(() => setLoadingContacts(false));
  }, [client]);

  const set = (k: keyof FormState, v: any) => setForm(prev => ({ ...prev, [k]: v }));

  const addContact = () => {
    if (!contactForm.nome.trim()) return;
    setForm(prev => ({ ...prev, contacts: [...prev.contacts, { ...contactForm }] }));
    setContactForm({ nome: '', email: '', area: '' });
  };

  const removeContact = (i: number) =>
    setForm(prev => ({ ...prev, contacts: prev.contacts.filter((_, j) => j !== i) }));

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('Nome é obrigatório'); return; }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        cnpj: form.cnpj || undefined,
        nomeFantasia: form.nomeFantasia || undefined,
        segmento: form.segmento || undefined,
        contacts: form.contacts,
      };
      if (isNew) {
        await apiCreateClient(payload);
        toast.success('Cliente criado com sucesso');
      } else {
        await apiUpdateClient(client.id, payload);
        toast.success('Cliente atualizado');
      }
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err.message ?? 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full h-8 rounded-md border border-border bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <h2 className="text-sm font-semibold text-foreground">
            {isNew ? 'Novo cliente' : `Editar — ${client.name}`}
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Nome *</label>
            <input className={inputCls} value={form.name} onChange={e => set('name', e.target.value)} placeholder="Razão social ou nome" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">CNPJ</label>
              <input
                className={inputCls}
                value={form.cnpj}
                onChange={e => set('cnpj', formatCNPJ(e.target.value))}
                placeholder="00.000.000/0000-00"
                inputMode="numeric"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Nome Fantasia</label>
              <input className={inputCls} value={form.nomeFantasia} onChange={e => set('nomeFantasia', e.target.value)} placeholder="Opcional" />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Segmento</label>
            <select
              className="w-full h-8 rounded-md border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              value={form.segmento}
              onChange={e => set('segmento', e.target.value)}
            >
              <option value="">— Selecionar —</option>
              {segmentos.map(s => (
                <option key={s.id} value={s.label}>{s.label}</option>
              ))}
            </select>
            {segmentos.length === 0 && (
              <p className="text-[10px] text-muted-foreground mt-1">
                Nenhum segmento cadastrado. Adicione em <strong>Cadastros → Calculadora → Segmento</strong>.
              </p>
            )}
          </div>

          {/* Contatos */}
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-2 uppercase tracking-wide">Contatos</label>

            {loadingContacts ? (
              <div className="space-y-1.5">
                {[1, 2].map(i => <Skeleton key={i} className="h-9 w-full rounded-lg" />)}
              </div>
            ) : (
              <>
                {form.contacts.length > 0 && (
                  <div className="space-y-1.5 mb-2">
                    {form.contacts.map((c, i) => (
                      <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-md border border-border bg-muted/30 group">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <span className="text-[10px] font-semibold text-primary">{c.nome.charAt(0).toUpperCase()}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-foreground truncate">{c.nome}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{[c.email, c.area].filter(Boolean).join(' · ')}</p>
                        </div>
                        <button onClick={() => removeContact(i)} className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-red-500 transition-all">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="p-3 rounded-lg border border-dashed border-border bg-muted/10 space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      className={inputCls}
                      placeholder="Nome *"
                      value={contactForm.nome}
                      onChange={e => setContactForm(p => ({ ...p, nome: e.target.value }))}
                      onKeyDown={e => e.key === 'Enter' && addContact()}
                    />
                    <input
                      className={inputCls}
                      placeholder="E-mail"
                      type="email"
                      value={contactForm.email}
                      onChange={e => setContactForm(p => ({ ...p, email: e.target.value }))}
                    />
                    <input
                      className={inputCls}
                      placeholder="Área"
                      value={contactForm.area}
                      onChange={e => setContactForm(p => ({ ...p, area: e.target.value }))}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addContact}
                    disabled={!contactForm.nome.trim()}
                    className="flex items-center gap-1.5 px-2.5 h-7 rounded-md bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 disabled:opacity-40 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    Adicionar contato
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-5 py-3 border-t border-border shrink-0">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">Cancelar</Button>
          <Button size="sm" onClick={handleSave} disabled={saving} className="text-xs">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Check className="w-3.5 h-3.5 mr-1" />}
            {isNew ? 'Criar cliente' : 'Salvar alterações'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── DeleteConfirm ─────────────────────────────────────────────────────────────

function DeleteConfirm({ client, onClose, onDeleted }: { client: ClientAdmin; onClose: () => void; onDeleted: () => void }) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiDeleteClient(client.id);
      toast.success(`"${client.name}" removido`);
      onDeleted();
      onClose();
    } catch (err: any) {
      toast.error(err.message ?? 'Erro ao remover');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-sm p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center shrink-0">
            <Trash2 className="w-4 h-4 text-red-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">Remover cliente</p>
            <p className="text-xs text-muted-foreground mt-1">
              Tem certeza que deseja remover <span className="font-medium text-foreground">"{client.name}"</span>?
              Os dimensionamentos vinculados não serão excluídos.
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">Cancelar</Button>
          <Button size="sm" onClick={handleDelete} disabled={deleting} className="text-xs bg-red-600 hover:bg-red-700 text-white border-0">
            {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Trash2 className="w-3.5 h-3.5 mr-1" />}
            Remover
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function ClientsPanelContent() {
  const { can, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canWrite  = isAdmin || can('clientes', 'write');
  const canEdit   = isAdmin || can('clientes', 'edit');
  const canDelete = isAdmin || can('clientes', 'delete');

  const [clients, setClients] = useState<ClientAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalClient, setModalClient] = useState<ClientAdmin | null | undefined>(undefined); // undefined = closed
  const [deleteClient, setDeleteClient] = useState<ClientAdmin | null>(null);
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchClients = async (q = search) => {
    setLoading(true);
    try {
      setClients(await apiGetAllClients(q));
    } catch (err: any) {
      toast.error(err.message ?? 'Erro ao carregar clientes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchClients(''); }, []);

  const handleSearch = (q: string) => {
    setSearch(q);
    if (searchRef.current) clearTimeout(searchRef.current);
    searchRef.current = setTimeout(() => fetchClients(q), 300);
  };

  const filtered = clients; // server-side search

  return (
    <>
    <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold glow-text">Gerenciar Clientes</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Cadastro completo de clientes e seus contatos</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => fetchClients(search)} disabled={loading} className="gap-1.5 text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </Button>
            {canWrite && (
              <Button size="sm" onClick={() => setModalClient(null)} className="gap-1.5 text-xs">
                <Plus className="w-3.5 h-3.5" />
                Novo cliente
              </Button>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {loading ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />) : [
            { label: 'Total de clientes', count: clients.length, color: 'text-primary' },
            { label: 'Ativos', count: clients.filter(c => c.isActive).length, color: 'text-green-400' },
            { label: 'Com contatos', count: clients.filter(c => c.contactsCount > 0).length, color: 'text-amber-400' },
          ].map(({ label, count, color }) => (
            <div key={label} className="glass-card p-4 text-center">
              <p className={`text-2xl font-bold ${color}`}>{count}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <input
            className="w-full h-9 rounded-md border border-border bg-muted pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            placeholder="Buscar por nome, nome fantasia ou CNPJ..."
            value={search}
            onChange={e => handleSearch(e.target.value)}
          />
        </div>

        {/* Table */}
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card p-12 text-center">
            <Users className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-40" />
            <p className="text-sm text-muted-foreground">
              {search ? 'Nenhum cliente encontrado para esta busca.' : 'Nenhum cliente cadastrado.'}
            </p>
          </div>
        ) : (
          <div className="glass-card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Nome</th>
                  <th className="text-left px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide hidden sm:table-cell">Nome Fantasia</th>
                  <th className="text-left px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Segmento</th>
                  <th className="text-left px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">CNPJ</th>
                  <th className="text-center px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Contatos</th>
                  <th className="text-center px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Status</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((client, i) => (
                  <tr
                    key={client.id}
                    className={`border-b border-border/50 hover:bg-muted/20 transition-colors ${i % 2 === 0 ? '' : 'bg-muted/5'}`}
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground text-sm truncate max-w-[180px]">{client.name}</p>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <p className="text-xs text-muted-foreground truncate max-w-[140px]">{client.nomeFantasia || '—'}</p>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {client.segmento ? (
                        <Badge variant="secondary" className="text-[10px]">{client.segmento}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <p className="text-xs text-muted-foreground font-mono">{maskCNPJ(client.cnpj)}</p>
                    </td>
                    <td className="px-4 py-3 text-center hidden md:table-cell">
                      {client.contactsCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs text-primary">
                          <Users className="w-3 h-3" />
                          {client.contactsCount}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant={client.isActive ? 'default' : 'outline'} className="text-[10px]">
                        {client.isActive ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {canEdit && (
                          <button
                            onClick={() => setModalClient(client)}
                            className="flex items-center gap-1 px-2 h-7 rounded-md border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            Editar
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => setDeleteClient(client)}
                            className="flex items-center gap-1 px-2 h-7 rounded-md border border-red-200 text-xs text-red-500 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 py-2.5 border-t border-border/50 text-xs text-muted-foreground">
              {filtered.length} cliente{filtered.length !== 1 ? 's' : ''} encontrado{filtered.length !== 1 ? 's' : ''}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {modalClient !== undefined && (
        <ClientModal
          client={modalClient}
          onClose={() => setModalClient(undefined)}
          onSaved={() => fetchClients(search)}
        />
      )}
      {deleteClient && (
        <DeleteConfirm
          client={deleteClient}
          onClose={() => setDeleteClient(null)}
          onDeleted={() => fetchClients(search)}
        />
      )}
    </>
  );
}

export default function ClientsPanel() {
  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto w-full px-4 py-10 space-y-6">
        <ClientsPanelContent />
      </div>
    </AppLayout>
  );
}
