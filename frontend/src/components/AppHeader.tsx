import { useNavigate } from 'react-router-dom';
import { Bot, Shield, LayoutDashboard, LogOut, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';

interface AppHeaderProps {
  title?: string;
}

const AppHeader = ({ title = 'Calculadora de Viabilidade' }: AppHeaderProps) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
      <div className="max-w-6xl mx-auto px-4 h-12 flex items-center justify-between gap-4">
        {/* Logo / título */}
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-sm font-semibold text-foreground hover:text-primary transition-colors"
        >
          <Bot className="w-4 h-4 text-primary shrink-0" />
          <span className="hidden sm:block truncate">{title}</span>
        </button>

        {/* Ações */}
        <div className="flex items-center gap-1">
          {/* Nome do usuário */}
          <span className="text-xs text-muted-foreground hidden sm:block px-2 truncate max-w-[160px]">
            {user?.name}
          </span>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2.5 gap-1.5 text-xs"
            onClick={() => navigate('/calculadora')}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span className="hidden sm:block">Calculadora de Viabilidade</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2.5 gap-1.5 text-xs"
            onClick={() => navigate('/client-analysis')}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span className="hidden sm:block">Painel Executivo</span>
          </Button>

          {user?.role === 'admin' && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 gap-1.5 text-xs text-primary hover:text-primary"
              onClick={() => navigate('/admin')}
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="hidden sm:block">Admin</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2.5 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            onClick={handleLogout}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:block">Sair</span>
          </Button>
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
