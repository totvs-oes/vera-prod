import { useState } from 'react';
import AppLayout from '@/components/AppLayout';
import { BusinessCaseProvider, useBusinessCase } from '@/context/BusinessCaseContext';
import { useCalculations } from '@/hooks/useCalculations';
import { PremissasTab } from '@/components/bc/PremissasTab';
import { DataRequestTab } from '@/components/bc/DataRequestTab';
import { LicencasTab } from '@/components/bc/LicencasTab';
import { EstruturaOrgTab } from '@/components/bc/EstruturaOrgTab';
import { FolhaPagamentosTab } from '@/components/bc/FolhaPagamentosTab';
import { OutrosCustosTab } from '@/components/bc/OutrosCustosTab';
import { FluxoCaixaTab } from '@/components/bc/FluxoCaixaTab';
import { DashboardTab } from '@/components/bc/DashboardTab';
import { SavedTab } from '@/components/bc/SavedTab';
import { exportToXLSX } from '@/utils/bc-exportUtils';
import { toast } from 'sonner';

const TABS = [
  { id: 'dashboard', label: 'Painel Executivo' },
  { id: 'premissas', label: 'Premissas' },
  { id: 'data-request', label: 'Data Request' },
  { id: 'licencas', label: 'Licencas' },
  { id: 'estrutura', label: 'Estrutura Org.' },
  { id: 'folha', label: 'Folha Pagamentos' },
  { id: 'outros', label: 'Outros Custos' },
  { id: 'fluxo', label: 'Fluxo de Caixa' },
  { id: 'salvos', label: 'Salvos' },
];

function BusinessCaseContent() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const ctx = useBusinessCase();
  const calc = useCalculations(ctx.premises, ctx.automations, ctx.recurringCosts, ctx.perpetuityGrowth);

  const handleExport = () => {
    try {
      exportToXLSX(ctx.premises, ctx.automations, ctx.recurringCosts, calc.annualSummaries, calc.metrics);
      toast.success('Arquivo exportado com sucesso!');
    } catch {
      toast.error('Erro ao exportar');
    }
  };

  const handleSave = async () => {
    if (!ctx.premises.clientName) {
      toast.error('Preencha o nome do cliente antes de salvar.');
      return;
    }
    const robotNames = ctx.automations.map(a => a.robotName).filter(Boolean);
    const duplicate = ctx.savedCases.find(sc =>
      sc.clientName === ctx.premises.clientName &&
      sc.automations.some(a => robotNames.includes(a.robotName))
    );
    if (duplicate) {
      if (!confirm(`Já existe um Business Case salvo para o cliente "${ctx.premises.clientName}" com robô(s) em comum. Deseja sobrescrever?`)) {
        return;
      }
    }
    try {
      const wasOverwrite = await ctx.saveCase();
      toast.success(wasOverwrite ? 'Business Case atualizado!' : 'Business Case salvo!');
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao salvar business case.');
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Sub-header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-card/50">
        <p className="text-xs text-muted-foreground">
          {ctx.premises.clientName || 'Novo projeto'}{ctx.premises.responsibleName ? ` • ${ctx.premises.responsibleName}` : ''}
        </p>
        <div className="flex gap-2">
          <button onClick={handleExport}
            className="bg-secondary text-secondary-foreground px-3 py-1.5 rounded-md text-xs font-medium hover:bg-secondary/80 border border-border">
            Exportar XLSX
          </button>
          <button onClick={handleSave}
            className="bg-primary text-primary-foreground px-3 py-1.5 rounded-md text-xs font-medium hover:bg-primary/90">
            Salvar Estimativa
          </button>
        </div>
      </div>

      {/* Tabs */}
      <nav className="border-b border-border bg-card/30 px-4 overflow-x-auto shrink-0">
        <div className="flex gap-0">
          {TABS.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}>
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4">
        {activeTab === 'dashboard' && <DashboardTab />}
        {activeTab === 'premissas' && <PremissasTab />}
        {activeTab === 'data-request' && <DataRequestTab />}
        {activeTab === 'licencas' && <LicencasTab />}
        {activeTab === 'estrutura' && <EstruturaOrgTab />}
        {activeTab === 'folha' && <FolhaPagamentosTab />}
        {activeTab === 'outros' && <OutrosCustosTab />}
        {activeTab === 'fluxo' && <FluxoCaixaTab />}
        {activeTab === 'salvos' && <SavedTab />}
      </div>
    </div>
  );
}

const BusinessCase = () => (
  <AppLayout>
    <BusinessCaseProvider>
      <BusinessCaseContent />
    </BusinessCaseProvider>
  </AppLayout>
);

export default BusinessCase;
