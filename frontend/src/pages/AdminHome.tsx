import AppLayout from '@/components/AppLayout';
import { PageTitle } from '@/components/PageTitle';
import { useAuth } from '@/context/AuthContext';
import { ReportsSection } from '@/components/reports/ReportsSection';

function greeting(name: string) {
  const h = new Date().getHours();
  const period = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return `${period}, ${name.split(' ')[0]}!`;
}

export default function AdminHome() {
  const { user, can } = useAuth();
  const canViewFinancial = user?.role === 'admin' || can('painel_executivo');

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">

        <PageTitle
          title={greeting(user?.name ?? 'usuário')}
          description={new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        />

        {/* Relatórios — dados financeiros de todos os clientes, restrito a quem tem acesso
            a dados financeiros */}
        {canViewFinancial && <ReportsSection />}

      </div>
    </AppLayout>
  );
}
