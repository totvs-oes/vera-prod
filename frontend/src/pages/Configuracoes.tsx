import { useState } from 'react';
import { Settings, Users, Shield, ClipboardList, UsersRound } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { cn } from '@/lib/utils';
import { UsuariosTab, PapeisTab } from '@/pages/AdminPanel';
import { CadastrosContent } from '@/pages/Cadastros';
import { ClientsPanelContent } from '@/pages/ClientsPanel';

type Tab = 'usuarios' | 'papeis' | 'cadastros' | 'clientes';

const TABS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: 'usuarios',  label: 'Usuários',  icon: Users        },
  { key: 'papeis',    label: 'Papéis',    icon: Shield       },
  { key: 'cadastros', label: 'Cadastros', icon: ClipboardList },
  { key: 'clientes',  label: 'Clientes',  icon: UsersRound   },
];

export default function Configuracoes() {
  const [tab, setTab] = useState<Tab>('usuarios');

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto w-full px-4 py-10 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Settings className="w-5 h-5 text-primary" />
          <h1 className="text-xl font-bold glow-text">Configurações</h1>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-border">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'flex items-center gap-1.5 px-4 py-2 text-xs font-medium border-b-2 -mb-px transition-colors',
                tab === t.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        {tab === 'usuarios'  && <UsuariosTab />}
        {tab === 'papeis'    && <PapeisTab />}
        {tab === 'cadastros' && <CadastrosContent />}
        {tab === 'clientes'  && <ClientsPanelContent />}
      </div>
    </AppLayout>
  );
}
