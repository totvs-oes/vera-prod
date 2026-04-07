import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, Shield, ArrowRight } from 'lucide-react';
import AppHeader from '@/components/AppHeader';
import { useAuth } from '@/context/AuthContext';

const AdminHome = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="min-h-screen grid-bg flex flex-col">
      <AppHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg space-y-8">
          {/* Saudação */}
          <div className="text-center space-y-1">
            <p className="text-muted-foreground text-sm">Bem-vindo de volta,</p>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {user?.name}
            </h1>
            <p className="text-xs text-muted-foreground">Para onde deseja ir?</p>
          </div>

          {/* Opções */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              onClick={() => navigate('/')}
              className="glass-card p-6 text-left space-y-3 hover:border-primary/50 hover:bg-primary/5 transition-all group"
            >
              <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                <LayoutDashboard className="w-5 h-5 text-primary" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">Aplicação</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Acesse a calculadora de viabilidade e dimensionamento de automações.
                </p>
              </div>
              <span className="flex items-center gap-1 text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                Acessar <ArrowRight className="w-3 h-3" />
              </span>
            </button>

            <button
              onClick={() => navigate('/admin')}
              className="glass-card p-6 text-left space-y-3 hover:border-primary/50 hover:bg-primary/5 transition-all group"
            >
              <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                <Shield className="w-5 h-5 text-primary" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">Painel Admin</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Gerencie usuários, aprove acessos e controle permissões.
                </p>
              </div>
              <span className="flex items-center gap-1 text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                Acessar <ArrowRight className="w-3 h-3" />
              </span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminHome;
