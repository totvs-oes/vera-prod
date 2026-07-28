import { useState, useEffect } from 'react';
import AppLayout from '@/components/AppLayout';
import { ClientComboboxField } from '@/components/ClientComboboxField';
import { apiGetClientEstimates, apiGetPremises, apiListWordTemplates, apiGetWordTemplate, WordTemplateInfo } from '@/lib/api';
import { buildEstimateItems, generatePDF, generateWord, generatePPT, ProposalData, EstimateItem } from '@/lib/proposal-generators';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { Loader2, FileText, FileType, Presentation, Bot, BrainCircuit, CheckSquare, Square, AlertTriangle, ArrowRight } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

function PropostasContent() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [clienteId, setClienteId] = useState<string | null>(null);
  const [clienteName, setClienteName] = useState('');
  const [loadingEstimates, setLoadingEstimates] = useState(false);
  const [allItems, setAllItems] = useState<EstimateItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [titulo, setTitulo] = useState('');
  const [validadeDias, setValidadeDias] = useState(30);
  const [introducao, setIntroducao] = useState('');
  const [condicoesComerciais, setCondicoesComerciais] = useState('');
  const [premissasAdicionais, setPremissasAdicionais] = useState('');
  const [generating, setGenerating] = useState<string | null>(null);
  const [premises, setPremises] = useState<string[]>([]);
  const [wordTemplates, setWordTemplates] = useState<WordTemplateInfo[]>([]);

  useEffect(() => {
    apiGetPremises().then(setPremises).catch(() => {});
    apiListWordTemplates().then(setWordTemplates).catch(() => {});
  }, []);

  // Carrega estimates ao selecionar cliente
  useEffect(() => {
    if (!clienteId) {
      setAllItems([]);
      setSelected(new Set());
      return;
    }
    setLoadingEstimates(true);
    apiGetClientEstimates(clienteId)
      .then(rows => {
        const items = buildEstimateItems(rows);
        setAllItems(items);
        // Seleção inicial reflete o campo `ativo` do banco; marcar/desmarcar aqui é só local, não grava no banco.
        setSelected(new Set(items.filter(i => i.row.ativo !== false).map(i => i.id)));
      })
      .catch(() => toast.error('Erro ao carregar dimensionamentos'))
      .finally(() => setLoadingEstimates(false));
  }, [clienteId]);

  // Título automático
  useEffect(() => {
    if (clienteName) setTitulo(`Proposta Comercial — ${clienteName}`);
    else setTitulo('');
  }, [clienteName]);

  const toggleItem = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === allItems.length) setSelected(new Set());
    else setSelected(new Set(allItems.map(i => i.id)));
  };

  const buildData = (): ProposalData => ({
    clientName: clienteName,
    titulo: titulo || `Proposta Comercial — ${clienteName}`,
    responsavel: user?.email ?? '',
    validadeDias,
    introducao,
    condicoesComerciais,
    premissasAdicionais,
    estimates: allItems.filter(i => selected.has(i.id)),
    dataGeracao: new Date().toLocaleDateString('pt-BR'),
    premises,
  });

  const validate = () => {
    if (!clienteName) { toast.error('Selecione um cliente'); return false; }
    if (selected.size === 0) { toast.error('Selecione ao menos um dimensionamento'); return false; }
    return true;
  };

  const handleGenerate = async (type: 'pdf' | 'word' | 'ppt', wordTemplate?: WordTemplateInfo) => {
    if (!validate()) return;
    const key = type === 'word' ? `word-${wordTemplate?.id ?? 'default'}` : type;
    setGenerating(key);
    try {
      const data = buildData();
      if (type === 'pdf') await generatePDF(data);
      else if (type === 'word') {
        const tpl = wordTemplate ? await apiGetWordTemplate(wordTemplate.id) : null;
        await generateWord(data, tpl);
      } else await generatePPT(data);
      toast.success(`${wordTemplate?.name ?? type.toUpperCase()} gerado com sucesso`);
    } catch (err: any) {
      toast.error(`Erro ao gerar ${wordTemplate?.name ?? type.toUpperCase()}: ${err?.message ?? ''}`);
    } finally {
      setGenerating(null);
    }
  };

  const selectedItems = allItems.filter(i => selected.has(i.id));
  const totalHoras = selectedItems.reduce((s, e) => s + (typeof e.results.propostaHoras === 'number' ? e.results.propostaHoras : 0), 0);
  const totalROI = selectedItems.reduce((s, e) => s + e.results.beneficiosAnuais, 0);

  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-foreground">Propostas</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Gere propostas comerciais profissionais para seus clientes</p>
      </div>

      {/* Etapa 1: Cliente */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center shrink-0">1</span>
          Selecionar Cliente
        </h2>
        <ClientComboboxField
          value={clienteName}
          onChange={(id, name) => { setClienteId(id); setClienteName(name); }}
        />
      </section>

      {/* Sem dimensionamentos: alerta */}
      {clienteId && !loadingEstimates && allItems.length === 0 && (
        <div className="flex items-start gap-3 p-4 rounded-lg border border-amber-200 bg-amber-50">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div className="space-y-2">
            <p className="text-sm font-medium text-amber-800">
              Este cliente não possui dimensionamentos vinculados.
            </p>
            <p className="text-xs text-amber-700">
              Para gerar uma proposta é necessário ter pelo menos 1 dimensionamento cadastrado.
            </p>
            <button
              type="button"
              onClick={() => navigate('/', { state: { prefillClient: { name: clienteName, technology: 'RPA' } } })}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 underline underline-offset-2 hover:opacity-80 transition-opacity"
            >
              Clique aqui para adicionar um dimensionamento
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* Etapa 2: Dimensionamentos */}
      {clienteId && (loadingEstimates || allItems.length > 0) && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center shrink-0">2</span>
            Dimensionamentos
            {allItems.length > 0 && (
              <button type="button" onClick={toggleAll} className="ml-auto text-[11px] text-primary hover:underline">
                {selected.size === allItems.length ? 'Desmarcar todos' : 'Selecionar todos'}
              </button>
            )}
          </h2>

          {loadingEstimates ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : allItems.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Nenhum dimensionamento encontrado para este cliente.
            </p>
          ) : (
            <div className="space-y-2">
              {allItems.map(item => {
                const isSelected = selected.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleItem(item.id)}
                    className={cn(
                      'w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors',
                      isSelected ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/50'
                    )}
                  >
                    {isSelected
                      ? <CheckSquare className="w-4 h-4 text-primary shrink-0" />
                      : <Square className="w-4 h-4 text-muted-foreground shrink-0" />
                    }
                    {item.type === 'ai'
                      ? <BrainCircuit className="w-4 h-4 text-purple-500 shrink-0" />
                      : <Bot className="w-4 h-4 text-blue-500 shrink-0" />
                    }
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{item.nome}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.type.toUpperCase()}
                        {item.area ? ` · ${item.area}` : ''}
                        {' · '}{item.results.viabilidade}
                        {' · '}{typeof item.results.propostaHoras === 'number' ? `${item.results.propostaHoras.toFixed(0)}h` : item.results.propostaHoras}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Resumo selecionados */}
          {selected.size > 0 && (
            <div className="flex gap-4 text-xs text-muted-foreground px-1">
              <span><span className="font-semibold text-foreground">{selected.size}</span> processo(s) selecionado(s)</span>
              <span>Total: <span className="font-semibold text-foreground">{totalHoras.toFixed(0)}h</span></span>
              <span>ROI: <span className="font-semibold text-foreground">R$ {totalROI.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}/ano</span></span>
            </div>
          )}
        </section>
      )}

      {/* Etapa 3: Dados da proposta */}
      {clienteId && allItems.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center shrink-0">3</span>
            Dados da Proposta
          </h2>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Título</label>
              <input
                className="w-full h-8 rounded-md border border-border bg-background px-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                value={titulo}
                onChange={e => setTitulo(e.target.value)}
                placeholder="Proposta Comercial — Cliente"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Validade (dias)</label>
              <input
                type="number"
                min={1}
                className="w-full h-8 rounded-md border border-border bg-background px-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                value={validadeDias}
                onChange={e => setValidadeDias(Number(e.target.value))}
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Responsável</label>
              <input
                className="w-full h-8 rounded-md border border-border bg-muted/50 text-muted-foreground px-2.5 text-sm cursor-not-allowed"
                value={user?.email ?? ''}
                readOnly
              />
            </div>

            <div className="col-span-2">
              <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Introdução / Apresentação</label>
              <textarea
                rows={4}
                className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring resize-none"
                value={introducao}
                onChange={e => setIntroducao(e.target.value)}
                placeholder="Descreva o contexto e objetivos desta proposta..."
              />
            </div>

            <div className="col-span-2">
              <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Condições Comerciais</label>
              <textarea
                rows={5}
                className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring resize-none"
                value={condicoesComerciais}
                onChange={e => setCondicoesComerciais(e.target.value)}
                placeholder="Ex.: Forma de pagamento, prazo de entrega, SLA, garantias, reajuste..."
              />
              <p className="mt-1 text-[10px] text-muted-foreground">
                Use o placeholder <code className="bg-muted px-1 rounded text-[10px]">{'{{condicoesComerciais}}'}</code> no template Word/PPT para posicionar este conteúdo.
              </p>
            </div>

            <div className="col-span-2">
              <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Premissas Adicionais</label>
              <textarea
                rows={4}
                className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring resize-none"
                value={premissasAdicionais}
                onChange={e => setPremissasAdicionais(e.target.value)}
                placeholder="Informe premissas específicas desta proposta (ex.: acesso ao ambiente de homologação será provido pelo cliente, APIs já disponíveis…)"
              />
              <p className="mt-1 text-[10px] text-muted-foreground">
                Use o placeholder <code className="bg-muted px-1 rounded text-[10px]">{'{{premissasAdicionais}}'}</code> no template Word/PPT para posicionar este conteúdo.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Etapa 4: Gerar */}
      {clienteId && allItems.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center shrink-0">4</span>
            Gerar Documentos
          </h2>

          <div className="flex flex-wrap gap-3">

            <button
              type="button"
              onClick={() => handleGenerate('pdf')}
              disabled={!!generating || selected.size === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 disabled:opacity-50 transition-colors hidden"
            >
              {generating === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              Gerar PDF
            </button>

            {wordTemplates.length > 0 ? (
              wordTemplates.map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleGenerate('word', t)}
                  disabled={!!generating || selected.size === 0}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {generating === `word-${t.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileType className="w-4 h-4" />}
                  {t.name}
                </button>
              ))
            ) : (
              <button
                type="button"
                onClick={() => handleGenerate('word')}
                disabled={!!generating || selected.size === 0}
                className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {generating === 'word-default' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileType className="w-4 h-4" />}
                Gerar Word
              </button>
            )}

            <button
              type="button"
              onClick={() => handleGenerate('ppt')}
              disabled={!!generating || selected.size === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 disabled:opacity-50 transition-colors"
            >
              {generating === 'ppt' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Presentation className="w-4 h-4" />}
              Gerar PPT
            </button>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Os arquivos serão baixados automaticamente para o seu computador.
          </p>
        </section>
      )}
    </div>
  );
}

export default function Propostas() {
  return (
    <AppLayout>
      <PropostasContent />
    </AppLayout>
  );
}
