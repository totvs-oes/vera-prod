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
import { MemoriaTab } from '@/components/bc/MemoriaTab';
import { exportToXLSX } from '@/utils/bc-exportUtils';
import { toast as sonnerToast } from 'sonner';
import { toast } from '@/hooks/use-toast';
import { type Premises, type Automation } from '@/types/businessCase';
import { useAuth } from '@/context/AuthContext';

function validateBC(premises: Premises, automations: Automation[]): string[] {
  const errors: string[] = [];

  // ── Premissas ──
  if (!premises.clientName)
    errors.push('Cliente não selecionado — aba Premissas');
  if (!premises.wacc || premises.wacc <= 0)
    errors.push('WACC deve ser maior que 0% — aba Premissas');

  // Projetos de consultoria
  premises.consultingProjects.forEach((cp, i) => {
    const n = i + 1;
    if (!cp.providerName)
      errors.push(`Consultoria ${n}: Prestador não preenchido — aba Premissas`);
    if (cp.estimatedCost <= 0)
      errors.push(`Consultoria ${n}: Custo estimado deve ser maior que 0 — aba Premissas`);
    if (!cp.paymentEndDate)
      errors.push(`Consultoria ${n}: Data fim de pagamento não preenchida — aba Premissas`);
    if (!cp.installments || cp.installments < 1)
      errors.push(`Consultoria ${n}: Qtd. parcelas inválida — aba Premissas`);
  });

  // ── Automações ──
  const enabled = automations.filter(a => a.enabled !== false);
  if (enabled.length === 0)
    errors.push('Nenhuma automação selecionada — aba Data Request');

  enabled.forEach(a => {
    if (!a.goLiveDate)
      errors.push(`Go Live não definido para "${a.robotName || 'sem nome'}" — aba Data Request`);
  });

  return errors;
}

const TABS = [
  { id: 'dashboard', label: 'Painel Executivo' },
  { id: 'premissas', label: 'Premissas' },
  { id: 'data-request', label: 'Data Request' },
  { id: 'licencas', label: 'Licencas' },
  { id: 'estrutura', label: 'Estrutura Org.' },
  { id: 'folha', label: 'Folha Pagamentos' },
  { id: 'outros', label: 'Outros Custos' },
  { id: 'fluxo', label: 'Fluxo de Caixa' },
  { id: 'memoria', label: 'Memória' },
  { id: 'salvos', label: 'Salvos' },
];

function BusinessCaseContent() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const ctx = useBusinessCase();
  const calc = useCalculations(ctx.premises, ctx.automations, ctx.recurringCosts, ctx.perpetuityGrowth);
  const { can, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canWrite = isAdmin || can('business_case', 'write');
  const canEdit = isAdmin || can('business_case', 'edit');
  const canDelete = isAdmin || can('business_case', 'delete');

  const handleExport = () => {
    try {
      exportToXLSX(ctx.premises, ctx.automations, ctx.recurringCosts, calc.annualSummaries, calc.metrics);
      toast.success('Arquivo exportado com sucesso!');
    } catch {
      toast.error('Erro ao exportar');
    }
  };

  const handleSave = async () => {
    const errors = validateBC(ctx.premises, ctx.automations);
    if (errors.length > 0) {
      toast({
        title: 'Campos obrigatórios não preenchidos',
        description: errors.join(' • '),
        variant: 'destructive',
      });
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
      sonnerToast.success(wasOverwrite ? 'Business Case atualizado!' : 'Business Case salvo!');
    } catch (err: any) {
      sonnerToast.error(err?.message ?? 'Erro ao salvar business case.');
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
          {canWrite && (
            <button onClick={handleSave}
              className="bg-primary text-primary-foreground px-3 py-1.5 rounded-md text-xs font-medium hover:bg-primary/90">
              Salvar Estimativa
            </button>
          )}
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
        {activeTab === 'memoria' && <MemoriaTab />}
        {activeTab === 'salvos' && <SavedTab onEdit={() => setActiveTab('premissas')} canEdit={canEdit} canDelete={canDelete} />}
      </div>
    </div>
  );
}

const BusinessCase = () => {
  const { can, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canWrite = isAdmin || can('business_case', 'write');
  const canEdit  = isAdmin || can('business_case', 'edit');
  return (
    <AppLayout>
      <BusinessCaseProvider isReadOnly={!canWrite && !canEdit}>
        <BusinessCaseContent />
      </BusinessCaseProvider>
    </AppLayout>
  );
};

export default BusinessCase;
