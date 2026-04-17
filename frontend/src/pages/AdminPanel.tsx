import { useEffect, useState } from 'react';
import { apiUrl } from '@/lib/api';
import {
  Check,
  X,
  Clock,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  UserX,
  KeyRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';
import AppLayout from '@/components/AppLayout';

interface UserRow {
  id: string;
  name: string;
  email: string;
  status: 'pending' | 'approved' | 'rejected' | 'inactive';
  role: 'user' | 'admin';
  created_at: string;
}

const statusLabel: Record<UserRow['status'], string> = {
  pending: 'Pendente',
  approved: 'Aprovado',
  rejected: 'Negado',
  inactive: 'Inativo',
};

const statusVariant: Record<UserRow['status'], 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'secondary',
  approved: 'default',
  rejected: 'destructive',
  inactive: 'outline',
};

const AdminPanel = () => {
  const { token } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/admin/users'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      setUsers(await res.json());
    } catch {
      toast.error('Erro ao carregar usuários');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const updateRole = async (id: string, role: 'admin' | 'user') => {
    setUpdating(id);
    try {
      const res = await fetch(apiUrl(`/api/admin/users/${id}/role`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error);
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
      toast.success(role === 'admin' ? 'Usuário promovido a admin' : 'Permissão de admin removida');
    } catch {
      toast.error('Erro ao atualizar permissão');
    } finally {
      setUpdating(null);
    }
  };

  const updateStatus = async (id: string, status: UserRow['status']) => {
    setUpdating(id);
    try {
      const res = await fetch(apiUrl(`/api/admin/users/${id}/status`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error);
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, status } : u)));
      const messages: Record<UserRow['status'], string> = {
        approved: 'Usuário aprovado',
        rejected: 'Usuário negado',
        pending: 'Usuário revertido para pendente',
        inactive: 'Usuário desativado',
      };
      toast.success(messages[status]);
    } catch {
      toast.error('Erro ao atualizar status');
    } finally {
      setUpdating(null);
    }
  };

  const resetPassword = async (id: string) => {
    setUpdating(id);
    try {
      const res = await fetch(apiUrl(`/api/admin/users/${id}/reset-password`), {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error);
        return;
      }
      toast.success(
        `Nova senha: ${data.newPassword}`,
        { duration: 10000, description: 'Copie agora — não será exibida novamente.' }
      );
    } catch {
      toast.error('Erro ao resetar senha');
    } finally {
      setUpdating(null);
    }
  };

  const pending = users.filter((u) => u.status === 'pending');
  const rest = users.filter((u) => u.status !== 'pending');

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto w-full px-4 py-10 space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold glow-text">Gerenciar usuários</h1>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchUsers}
            disabled={loading}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-3">
          {loading ? Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          )) : [
            { label: 'Pendentes', count: users.filter((u) => u.status === 'pending').length, color: 'text-yellow-400' },
            { label: 'Aprovados', count: users.filter((u) => u.status === 'approved').length, color: 'text-green-400' },
            { label: 'Negados', count: users.filter((u) => u.status === 'rejected').length, color: 'text-red-400' },
            { label: 'Inativos', count: users.filter((u) => u.status === 'inactive').length, color: 'text-muted-foreground' },
          ].map(({ label, count, color }) => (
            <div key={label} className="glass-card p-4 text-center">
              <p className={`text-2xl font-bold ${color}`}>{count}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            </div>
          ))}
        </div>

        {/* Pending section */}
        {pending.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-yellow-400" />
              <h2 className="text-sm font-semibold text-foreground/80 uppercase tracking-wide">
                Aguardando aprovação ({pending.length})
              </h2>
            </div>
            <div className="space-y-2">
              {pending.map((u) => (
                <UserCard
                  key={u.id}
                  user={u}
                  updating={updating === u.id}
                  onApprove={() => updateStatus(u.id, 'approved')}
                  onReject={() => updateStatus(u.id, 'rejected')}
                  onDeactivate={() => updateStatus(u.id, 'inactive')}
                  onPromote={() => updateRole(u.id, 'admin')}
                  onDemote={() => updateRole(u.id, 'user')}
                  onResetPassword={() => resetPassword(u.id)}
                />
              ))}
            </div>
          </section>
        )}

        {/* All users section */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground/80 uppercase tracking-wide">
            Todos os usuários ({users.length})
          </h2>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : users.length === 0 ? (
            <p className="text-muted-foreground text-sm py-4">Nenhum usuário cadastrado.</p>
          ) : (
            <div className="space-y-2">
              {[...pending, ...rest].map((u) => (
                <UserCard
                  key={u.id}
                  user={u}
                  updating={updating === u.id}
                  onApprove={() => updateStatus(u.id, 'approved')}
                  onReject={() => updateStatus(u.id, 'rejected')}
                  onPending={() => updateStatus(u.id, 'pending')}
                  onDeactivate={() => updateStatus(u.id, 'inactive')}
                  onPromote={() => updateRole(u.id, 'admin')}
                  onDemote={() => updateRole(u.id, 'user')}
                  onResetPassword={() => resetPassword(u.id)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </AppLayout>
  );
};

const UserCard = ({
  user,
  updating,
  onApprove,
  onReject,
  onPending,
  onDeactivate,
  onPromote,
  onDemote,
  onResetPassword,
}: {
  user: UserRow;
  updating: boolean;
  onApprove: () => void;
  onReject: () => void;
  onPending?: () => void;
  onDeactivate: () => void;
  onPromote: () => void;
  onDemote: () => void;
  onResetPassword: () => void;
}) => (
  <div className="glass-card p-4 flex items-center justify-between gap-4">
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-2 flex-wrap">
        <p className="text-sm font-medium text-foreground truncate">{user.name}</p>
        {user.role === 'admin' && (
          <Badge variant="outline" className="text-xs px-1.5 py-0 border-primary/40 text-primary">
            admin
          </Badge>
        )}
      </div>
      <p className="text-xs text-muted-foreground truncate">{user.email}</p>
      <p className="text-xs text-muted-foreground mt-0.5">
        Cadastrado em {new Date(user.created_at).toLocaleDateString('pt-BR')}
      </p>
    </div>

    <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
      <Badge variant={statusVariant[user.status]} className="text-xs">
        {statusLabel[user.status]}
      </Badge>

      {user.status !== 'approved' && (
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2 gap-1 text-xs text-green-400 border-green-400/30 hover:bg-green-400/10"
          disabled={updating}
          onClick={onApprove}
        >
          <Check className="w-3.5 h-3.5" />
          Aprovar
        </Button>
      )}

      {user.status !== 'rejected' && (
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2 gap-1 text-xs text-red-400 border-red-400/30 hover:bg-red-400/10"
          disabled={updating}
          onClick={onReject}
        >
          <X className="w-3.5 h-3.5" />
          Negar
        </Button>
      )}

      {user.status !== 'inactive' && (
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2 gap-1 text-xs text-orange-400 border-orange-400/30 hover:bg-orange-400/10"
          disabled={updating}
          onClick={onDeactivate}
        >
          <UserX className="w-3.5 h-3.5" />
          Desativar
        </Button>
      )}

      {(user.status === 'rejected' || user.status === 'inactive') && onPending && (
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2 gap-1 text-xs text-muted-foreground"
          disabled={updating}
          onClick={onPending}
        >
          <Clock className="w-3.5 h-3.5" />
          Pendente
        </Button>
      )}

      <Button
        size="sm"
        variant="outline"
        className="h-7 px-2 gap-1 text-xs text-yellow-400 border-yellow-400/30 hover:bg-yellow-400/10"
        disabled={updating}
        onClick={onResetPassword}
      >
        <KeyRound className="w-3.5 h-3.5" />
        Reset senha
      </Button>

      {user.role !== 'admin' ? (
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2 gap-1 text-xs text-primary border-primary/30 hover:bg-primary/10"
          disabled={updating}
          onClick={onPromote}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Tornar admin
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2 gap-1 text-xs text-muted-foreground border-border hover:bg-muted"
          disabled={updating}
          onClick={onDemote}
        >
          <ShieldOff className="w-3.5 h-3.5" />
          Remover admin
        </Button>
      )}
    </div>
  </div>
);

export default AdminPanel;
