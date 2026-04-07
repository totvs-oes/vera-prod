import { Clock, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { useNavigate } from 'react-router-dom';

const Pending = () => {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen grid-bg flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center space-y-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-warning/10 border border-warning/30">
          <Clock className="w-8 h-8 text-yellow-400" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Cadastro em análise
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Olá, <span className="text-foreground font-medium">{user?.name}</span>! Seu cadastro
            foi recebido e está aguardando aprovação do administrador. Você receberá acesso assim
            que for aprovado.
          </p>
        </div>

        <Button variant="outline" onClick={handleLogout} className="gap-2">
          <LogOut className="w-4 h-4" />
          Sair
        </Button>
      </div>
    </div>
  );
};

export default Pending;
