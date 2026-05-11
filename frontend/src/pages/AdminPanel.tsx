import { useEffect, useState } from 'react';
import { apiUrl, apiGetRoles, apiCreateRole, apiUpdateRole, apiDeleteRole, apiSaveRolePermissions, apiAssignUserRole } from '@/lib/api';
import type { Role, ScreenPermission } from '@/lib/api';
import { SCREENS } from '@/types/permissions';
import {
  Check, X, Clock, RefreshCw, ShieldCheck, ShieldOff, UserX, KeyRound,
  Plus, Trash2, Save, Pencil, Shield,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';
import AppLayout from '@/components/AppLayout';
import { cn } from '@/lib/utils';

interface UserRow {
  id: string;
  name: string;
  email: string;
  status: 'pending' | 'approved' | 'rejected' | 'inactive';
  role: 'user' | 'admin';
  role_id: string | null;
  role_name: string | null;
  created_at: string;
}

const statusLabel: Record<UserRow['status'], string> = {
  pending: 'Pendente', approved: 'Aprovado', rejected: 'Negado', inactive: 'Inativo',
};
const statusVariant: Record<UserRow['status'], 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'secondary', approved: 'default', rejected: 'destructive', inactive: 'outline',
};

const ACTIONS = [
  { key: 'canRead',   label: 'Ler' },
  { key: 'canWrite',  label: 'Criar' },
  { key: 'canEdit',   label: 'Editar' },
  { key: 'canDelete', label: 'Excluir' },
] as const;

// ── Papéis tab ─────────────────────────────────────────────────────────────────

function PapeisTab() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Role | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [perms, setPerms] = useState<Record<string, ScreenPermission>>({});
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');

  const load = async () => {
    setLoading(true);
    try { setRoles(await apiGetRoles()); }
    catch { toast.error('Erro ao carregar papéis'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const selectRole = (r: Role) => {
    setSelected(r);
    setEditName(r.name);
    setEditDesc(r.description);
    const map: Record<string, ScreenPermission> = {};
    SCREENS.forEach(s => {
      const existing = r.permissions.find(p => p.screen === s.key);
      map[s.key] = existing ?? { screen: s.key, canRead: false, canWrite: false, canEdit: false, canDelete: false };
    });
    setPerms(map);
  };

  const togglePerm = (screen: string, action: keyof ScreenPermission) => {
    if (action === 'screen') return;
    setPerms(prev => ({
      ...prev,
      [screen]: { ...prev[screen], [action]: !prev[screen][action] },
    }));
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await apiUpdateRole(selected.id, { name: editName, description: editDesc });
      await apiSaveRolePermissions(selected.id, Object.values(perms));
      toast.success('Papel salvo');
      await load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      const created = await apiCreateRole({ name: newName.trim() });
      setNewName('');
      setCreating(false);
      await load();
      selectRole(created);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir este papel? Usuários atribuídos perderão acesso.')) return;
    try {
      await apiDeleteRole(id);
      if (selected?.id === id) setSelected(null);
      await load();
      toast.success('Papel excluído');
    } catch {
      toast.error('Erro ao excluir papel');
    }
  };

  return (
    <div className="flex gap-6 min-h-[500px]">
      {/* Left: role list */}
      <div className="w-56 shrink-0 space-y-2">
        <div className="flex items-center justify-between mb-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Papéis</p>
          <button
            onClick={() => setCreating(c => !c)}
            className="w-6 h-6 flex items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {creating && (
          <div className="flex gap-1">
            <input
              autoFocus
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleCreate(); if (e.key === 'Escape') setCreating(false); }}
              placeholder="Nome do papel"
              className="flex-1 h-7 rounded-md border border-border bg-background px-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <button onClick={handleCreate} className="w-7 h-7 flex items-center justify-center rounded-md bg-primary text-primary-foreground text-xs">
              <Check className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-1.5">{[1,2,3].map(i => <Skeleton key={i} className="h-9 rounded-md" />)}</div>
        ) : roles.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">Nenhum papel criado</p>
        ) : (
          <div className="space-y-1">
            {roles.map(r => (
              <div
                key={r.id}
                onClick={() => selectRole(r)}
                className={cn(
                  'flex items-center justify-between px-2.5 py-2 rounded-md cursor-pointer group transition-colors',
                  selected?.id === r.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted text-foreground'
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-xs font-medium truncate">{r.name}</span>
                </div>
                <button
                  onClick={e => { e.stopPropagation(); handleDelete(r.id); }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded text-muted-foreground hover:text-rose-500 transition-all"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right: permission editor */}
      {selected ? (
        <div className="flex-1 space-y-4">
          {/* Name + description */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">Nome</label>
              <input
                value={editName}
                onChange={e => setEditName(e.target.value)}
                className="w-full h-8 rounded-md border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">Descrição</label>
              <input
                value={editDesc}
                onChange={e => setEditDesc(e.target.value)}
                placeholder="Opcional"
                className="w-full h-8 rounded-md border border-border bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>

          {/* Permission matrix */}
          <div className="rounded-lg border border-border overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left px-3 py-2 font-semibold text-muted-foreground uppercase tracking-wide w-48">Tela</th>
                  {ACTIONS.map(a => (
                    <th key={a.key} className="text-center px-3 py-2 font-semibold text-muted-foreground uppercase tracking-wide w-20">{a.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {SCREENS.map(s => (
                  <tr key={s.key} className="hover:bg-muted/20 transition-colors">
                    <td className="px-3 py-2 text-foreground font-medium">
                      <div className="flex items-center gap-2">
                        {s.label}
                        {s.readOnly && (
                          <span className="text-[10px] text-muted-foreground border border-border rounded px-1 py-0.5 leading-none">somente leitura</span>
                        )}
                      </div>
                    </td>
                    {ACTIONS.map(a => (
                      <td key={a.key} className="text-center px-3 py-2">
                        {a.key === 'canRead' || !s.readOnly ? (
                          <input
                            type="checkbox"
                            checked={perms[s.key]?.[a.key] ?? false}
                            onChange={() => togglePerm(s.key, a.key)}
                            className="w-4 h-4 accent-primary cursor-pointer"
                          />
                        ) : (
                          <span className="text-muted-foreground/30">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <Button size="sm" onClick={handleSave} disabled={saving} className="gap-1.5">
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Salvando…' : 'Salvar permissões'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
          <div className="text-center space-y-2">
            <Shield className="w-10 h-10 mx-auto opacity-20" />
            <p>Selecione um papel para editar as permissões</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── AdminPanel ──────────────────────────────────────────────────────────────────

const AdminPanel = () => {
  const { token } = useAuth();
  const [tab, setTab] = useState<'usuarios' | 'papeis'>('usuarios');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/admin/users'), { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error();
      setUsers(await res.json());
    } catch { toast.error('Erro ao carregar usuários'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchUsers();
    apiGetRoles().then(setRoles).catch(() => {});
  }, []);

  const updateRole = async (id: string, role: 'admin' | 'user') => {
    setUpdating(id);
    try {
      const res = await fetch(apiUrl(`/api/admin/users/${id}/role`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      setUsers(prev => prev.map(u => u.id === id ? { ...u, role } : u));
      toast.success(role === 'admin' ? 'Usuário promovido a admin' : 'Permissão de admin removida');
    } catch { toast.error('Erro ao atualizar permissão'); }
    finally { setUpdating(null); }
  };

  const updateStatus = async (id: string, status: UserRow['status']) => {
    setUpdating(id);
    try {
      const res = await fetch(apiUrl(`/api/admin/users/${id}/status`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      setUsers(prev => prev.map(u => u.id === id ? { ...u, status } : u));
      const messages: Record<UserRow['status'], string> = {
        approved: 'Usuário aprovado', rejected: 'Usuário negado',
        pending: 'Usuário revertido para pendente', inactive: 'Usuário desativado',
      };
      toast.success(messages[status]);
    } catch { toast.error('Erro ao atualizar status'); }
    finally { setUpdating(null); }
  };

  const resetPassword = async (id: string) => {
    setUpdating(id);
    try {
      const res = await fetch(apiUrl(`/api/admin/users/${id}/reset-password`), {
        method: 'PATCH', headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      toast.success(`Nova senha: ${data.newPassword}`, { duration: 10000, description: 'Copie agora — não será exibida novamente.' });
    } catch { toast.error('Erro ao resetar senha'); }
    finally { setUpdating(null); }
  };

  const assignRole = async (userId: string, roleId: string | null) => {
    try {
      await apiAssignUserRole(userId, roleId);
      setUsers(prev => prev.map(u => {
        if (u.id !== userId) return u;
        const r = roles.find(r => r.id === roleId);
        return { ...u, role_id: roleId, role_name: r?.name ?? null };
      }));
      toast.success(roleId ? 'Papel atribuído' : 'Papel removido');
    } catch { toast.error('Erro ao atribuir papel'); }
  };

  const pending = users.filter(u => u.status === 'pending');
  const rest = users.filter(u => u.status !== 'pending');

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto w-full px-4 py-10 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold glow-text">Painel Admin</h1>
          {tab === 'usuarios' && (
            <Button variant="outline" size="sm" onClick={fetchUsers} disabled={loading} className="gap-1.5 text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </Button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-border">
          {([
            { key: 'usuarios', label: 'Usuários' },
            { key: 'papeis',   label: 'Papéis' },
          ] as const).map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'px-4 py-2 text-xs font-medium border-b-2 -mb-px transition-colors',
                tab === t.key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'papeis' ? (
          <PapeisTab />
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-4 gap-3">
              {loading ? Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              )) : [
                { label: 'Pendentes', count: users.filter(u => u.status === 'pending').length,  color: 'text-yellow-400' },
                { label: 'Aprovados', count: users.filter(u => u.status === 'approved').length, color: 'text-green-400' },
                { label: 'Negados',   count: users.filter(u => u.status === 'rejected').length, color: 'text-red-400' },
                { label: 'Inativos',  count: users.filter(u => u.status === 'inactive').length, color: 'text-muted-foreground' },
              ].map(({ label, count, color }) => (
                <div key={label} className="glass-card p-4 text-center">
                  <p className={`text-2xl font-bold ${color}`}>{count}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
                </div>
              ))}
            </div>

            {pending.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-yellow-400" />
                  <h2 className="text-sm font-semibold text-foreground/80 uppercase tracking-wide">
                    Aguardando aprovação ({pending.length})
                  </h2>
                </div>
                <div className="space-y-2">
                  {pending.map(u => (
                    <UserCard key={u.id} user={u} roles={roles} updating={updating === u.id}
                      onApprove={() => updateStatus(u.id, 'approved')}
                      onReject={() => updateStatus(u.id, 'rejected')}
                      onDeactivate={() => updateStatus(u.id, 'inactive')}
                      onPromote={() => updateRole(u.id, 'admin')}
                      onDemote={() => updateRole(u.id, 'user')}
                      onResetPassword={() => resetPassword(u.id)}
                      onAssignRole={roleId => assignRole(u.id, roleId)}
                    />
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground/80 uppercase tracking-wide">
                Todos os usuários ({users.length})
              </h2>
              {loading ? (
                <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}</div>
              ) : users.length === 0 ? (
                <p className="text-muted-foreground text-sm py-4">Nenhum usuário cadastrado.</p>
              ) : (
                <div className="space-y-2">
                  {[...pending, ...rest].map(u => (
                    <UserCard key={u.id} user={u} roles={roles} updating={updating === u.id}
                      onApprove={() => updateStatus(u.id, 'approved')}
                      onReject={() => updateStatus(u.id, 'rejected')}
                      onPending={() => updateStatus(u.id, 'pending')}
                      onDeactivate={() => updateStatus(u.id, 'inactive')}
                      onPromote={() => updateRole(u.id, 'admin')}
                      onDemote={() => updateRole(u.id, 'user')}
                      onResetPassword={() => resetPassword(u.id)}
                      onAssignRole={roleId => assignRole(u.id, roleId)}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
};

// ── UserCard ────────────────────────────────────────────────────────────────────

const UserCard = ({
  user, roles, updating,
  onApprove, onReject, onPending, onDeactivate,
  onPromote, onDemote, onResetPassword, onAssignRole,
}: {
  user: UserRow; roles: Role[]; updating: boolean;
  onApprove: () => void; onReject: () => void; onPending?: () => void;
  onDeactivate: () => void; onPromote: () => void; onDemote: () => void;
  onResetPassword: () => void; onAssignRole: (roleId: string | null) => void;
}) => (
  <div className="glass-card p-4 space-y-3">
    <div className="flex items-center justify-between gap-4 flex-wrap">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-medium text-foreground truncate">{user.name}</p>
          {user.role === 'admin' && (
            <Badge variant="outline" className="text-xs px-1.5 py-0 border-primary/40 text-primary">admin</Badge>
          )}
          {user.role_name && user.role !== 'admin' && (
            <Badge variant="outline" className="text-xs px-1.5 py-0 border-border text-muted-foreground gap-1">
              <Shield className="w-2.5 h-2.5" />{user.role_name}
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Cadastrado em {new Date(user.created_at).toLocaleDateString('pt-BR')}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
        <Badge variant={statusVariant[user.status]} className="text-xs">{statusLabel[user.status]}</Badge>

        {user.status !== 'approved' && (
          <Button size="sm" variant="outline" className="h-7 px-2 gap-1 text-xs text-green-400 border-green-400/30 hover:bg-green-400/10" disabled={updating} onClick={onApprove}>
            <Check className="w-3.5 h-3.5" /> Aprovar
          </Button>
        )}
        {user.status !== 'rejected' && (
          <Button size="sm" variant="outline" className="h-7 px-2 gap-1 text-xs text-red-400 border-red-400/30 hover:bg-red-400/10" disabled={updating} onClick={onReject}>
            <X className="w-3.5 h-3.5" /> Negar
          </Button>
        )}
        {user.status !== 'inactive' && (
          <Button size="sm" variant="outline" className="h-7 px-2 gap-1 text-xs text-orange-400 border-orange-400/30 hover:bg-orange-400/10" disabled={updating} onClick={onDeactivate}>
            <UserX className="w-3.5 h-3.5" /> Desativar
          </Button>
        )}
        {(user.status === 'rejected' || user.status === 'inactive') && onPending && (
          <Button size="sm" variant="outline" className="h-7 px-2 gap-1 text-xs text-muted-foreground" disabled={updating} onClick={onPending}>
            <Clock className="w-3.5 h-3.5" /> Pendente
          </Button>
        )}
        <Button size="sm" variant="outline" className="h-7 px-2 gap-1 text-xs text-yellow-400 border-yellow-400/30 hover:bg-yellow-400/10" disabled={updating} onClick={onResetPassword}>
          <KeyRound className="w-3.5 h-3.5" /> Reset senha
        </Button>
        {user.role !== 'admin' ? (
          <Button size="sm" variant="outline" className="h-7 px-2 gap-1 text-xs text-primary border-primary/30 hover:bg-primary/10" disabled={updating} onClick={onPromote}>
            <ShieldCheck className="w-3.5 h-3.5" /> Tornar admin
          </Button>
        ) : (
          <Button size="sm" variant="outline" className="h-7 px-2 gap-1 text-xs text-muted-foreground border-border hover:bg-muted" disabled={updating} onClick={onDemote}>
            <ShieldOff className="w-3.5 h-3.5" /> Remover admin
          </Button>
        )}
      </div>
    </div>

    {/* Role assignment — only for non-admin users */}
    {user.role !== 'admin' && (
      <div className="flex items-center gap-2 pt-1 border-t border-border">
        <Shield className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <span className="text-xs text-muted-foreground">Papel:</span>
        <select
          value={user.role_id ?? ''}
          onChange={e => onAssignRole(e.target.value || null)}
          className="h-7 rounded-md border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <option value="">— Sem papel —</option>
          {roles.map(r => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
      </div>
    )}
  </div>
);

export default AdminPanel;
