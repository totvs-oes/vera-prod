import { useState } from 'react';
import { useBusinessCase } from '@/context/BusinessCaseContext';
import { formatCurrency } from '@/utils/bc-formatters';

export function SavedTab() {
  const { savedCases, loadCase, deleteCase } = useBusinessCase();
  const [filterClient, setFilterClient] = useState('');
  const [filterResponsible, setFilterResponsible] = useState('');

  const clients = [...new Set(savedCases.map(c => c.clientName).filter(Boolean))];
  const responsibles = [...new Set(savedCases.map(c => c.responsibleName).filter(Boolean))];

  const filtered = savedCases.filter(c => {
    if (filterClient && c.clientName !== filterClient) return false;
    if (filterResponsible && c.responsibleName !== filterResponsible) return false;
    return true;
  });

  return (
    <div className="space-y-4 max-w-5xl">
      <h3 className="bc-section-title">Business Cases Salvos</h3>

      <div className="bc-card flex flex-wrap gap-4">
        <div>
          <label className="text-xs text-muted-foreground block mb-1">Filtrar por Cliente</label>
          <select className="bc-select w-48" value={filterClient} onChange={e => setFilterClient(e.target.value)}>
            <option value="">Todos</option>
            {clients.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground block mb-1">Filtrar por Responsável</label>
          <select className="bc-select w-48" value={filterResponsible} onChange={e => setFilterResponsible(e.target.value)}>
            <option value="">Todos</option>
            {responsibles.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bc-card text-center text-muted-foreground py-12">
          Nenhum business case salvo encontrado.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(c => (
            <div key={c.id} className="bc-card flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">{c.clientName || 'Sem cliente'}</p>
                <p className="text-xs text-muted-foreground">
                  Responsável: {c.responsibleName} • {c.automations.length} automações •
                  Salvo em: {new Date(c.savedAt).toLocaleDateString('pt-BR')}
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => loadCase(c)}
                  className="bg-primary text-primary-foreground px-3 py-1.5 rounded text-sm hover:bg-primary/90">
                  Editar
                </button>
                <button onClick={() => { if (confirm('Deseja realmente excluir?')) deleteCase(c.id); }}
                  className="bg-destructive text-destructive-foreground px-3 py-1.5 rounded text-sm hover:bg-destructive/90">
                  Excluir
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
