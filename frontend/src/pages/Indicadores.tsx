import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Gauge } from 'lucide-react';
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import AppLayout from '@/components/AppLayout';
import { PageTitle } from '@/components/PageTitle';
import { useAuth } from '@/context/AuthContext';
import { usePipeline } from '@/context/PipelineContext';
import { apiGetCustomIndicators, apiUpdateCustomIndicator, apiDeleteCustomIndicator, apiGetEstimates, apiGetAnalyticsCatalog } from '@/lib/api';
import { CustomIndicator, IndicatorFilters, EMPTY_FILTERS } from '@/types/customIndicator';
import type { AnalyticsCatalog } from '@/types/analytics';
import { globalFiltersToCatalog } from '@/lib/analytics-global-filters';
import {
  calculateCustomIndicatorSeries, calculateCustomIndicatorMatrix, calculateCustomIndicatorBubble,
  calculateCustomIndicatorParallel, calculateCustomIndicatorSlope, calculateCustomIndicatorBoxPlot,
  resolveIndicatorValue,
  SeriesPoint, MatrixData, BubbleData, ParallelData, SlopeData, BoxPlotData,
} from '@/lib/custom-indicator-engine';
import { IndicatorBuilderModal } from '@/components/indicadores/IndicatorBuilderModal';
import { CatalogIndicatorModal } from '@/components/indicadores/CatalogIndicatorModal';
import { IndicatorFiltersBar } from '@/components/indicadores/IndicatorFiltersBar';
import { IndicatorCard } from '@/components/indicadores/IndicatorCard';
import { CatalogIndicatorCard } from '@/components/indicadores/CatalogIndicatorCard';
import { DataExplorerModal } from '@/components/indicadores/DataExplorerModal';

// Um indicador conta como "financeiro" (visível só a quem tem acesso a dados financeiros)
// quando é legado sobre estimativas, ou de catálogo sobre estimativas/business cases.
function isFinancialIndicator(ind: CustomIndicator): boolean {
  if (ind.config.engine === 'catalog') {
    const src = ind.config.catalog?.source;
    return src === 'estimates' || src === 'business_cases';
  }
  return ind.config.source === 'estimates';
}

export default function Indicadores() {
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canViewFinancial = isAdmin || can('painel_executivo');
  const { cards, columns, loading: pipelineLoading } = usePipeline();

  const [indicators, setIndicators] = useState<CustomIndicator[]>([]);
  const [estimates, setEstimates] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<AnalyticsCatalog | null>(null);
  const [filters, setFilters] = useState<IndicatorFilters>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  // Qual builder abrir: 'catalog' pros indicadores novos e os de catálogo; 'legacy' só pra
  // editar indicadores antigos (preserva o construtor original, sem regressão).
  const [modalMode, setModalMode] = useState<'catalog' | 'legacy'>('catalog');
  const [editing, setEditing] = useState<CustomIndicator | null>(null);
  // O modal só lê `editing` na primeira montagem (useState inicial) — sem isso, abrir "Novo
  // indicador" depois de editar (ou criar) outro reaproveita a instância e mostra os valores
  // antigos. Trocar a `key` a cada abertura força uma montagem nova com o estado certo.
  const [modalKey, setModalKey] = useState(0);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const openModal = (indicator: CustomIndicator | null) => {
    // Novo indicador → builder de catálogo. Editar: usa o builder do motor do próprio indicador.
    setModalMode(indicator && indicator.config.engine !== 'catalog' ? 'legacy' : 'catalog');
    setEditing(indicator);
    setModalKey(k => k + 1);
    setModalOpen(true);
  };

  const refresh = () => {
    apiGetCustomIndicators()
      .then(setIndicators)
      .catch(() => toast.error('Erro ao carregar indicadores'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { refresh(); }, []);

  // Catálogo da camada analítica — usado pra rotular os valores dos indicadores de catálogo.
  useEffect(() => {
    apiGetAnalyticsCatalog().then(setCatalog).catch(() => { /* catálogo indisponível: cards de catálogo mostram as chaves cruas */ });
  }, []);

  // Só os indicadores legados (engine client-side) precisam do array de estimativas carregado
  // no navegador — os de catálogo agregam direto no servidor.
  const needsEstimates = indicators.some(i => i.config.engine !== 'catalog' && i.config.source === 'estimates');
  useEffect(() => {
    if (!needsEstimates || !canViewFinancial) return;
    apiGetEstimates().then(setEstimates).catch(() => toast.error('Erro ao carregar dados financeiros'));
  }, [needsEstimates, canViewFinancial]);

  // Indicadores financeiros só aparecem pra quem tem acesso a dados financeiros — mesma
  // regra usada na Home (canViewFinancial).
  const visibleIndicators = useMemo(
    () => indicators.filter(i => !isFinancialIndicator(i) || canViewFinancial),
    [indicators, canViewFinancial]
  );
  // Memos do engine só rodam pros legados — os de catálogo têm seu próprio card que busca no servidor.
  const legacyIndicators = useMemo(
    () => visibleIndicators.filter(i => i.config.engine !== 'catalog'),
    [visibleIndicators]
  );

  const segments = useMemo(() => {
    const set = new Set<string>();
    cards.forEach(c => { if (c.segmento) set.add(c.segmento); });
    return Array.from(set).sort();
  }, [cards]);

  // Série agrupada, calculada uma vez por indicador com "Agrupar por" setado — serve tanto
  // pro Gráfico (a série inteira) quanto pro Número (acha o ponto do "Selecionar valor").
  const groupedSeries = useMemo(() => {
    const map = new Map<string, SeriesPoint[]>();
    legacyIndicators.forEach(ind => {
      if (!ind.config.groupBy) return;
      map.set(ind.id, calculateCustomIndicatorSeries(ind.config, filters, { cards, columns, estimates }));
    });
    return map;
  }, [legacyIndicators, filters, cards, columns, estimates]);

  const values = useMemo(() => {
    const map = new Map<string, number>();
    legacyIndicators.forEach(ind => {
      if (ind.config.visualization === 'chart') return;
      map.set(ind.id, resolveIndicatorValue(ind.config, filters, { cards, columns, estimates }, groupedSeries.get(ind.id)));
    });
    return map;
  }, [legacyIndicators, filters, cards, columns, estimates, groupedSeries]);

  // Rótulo do valor escolhido (ex.: "Proposta") pra mostrar como legenda no card de Número.
  const groupLabels = useMemo(() => {
    const map = new Map<string, string>();
    legacyIndicators.forEach(ind => {
      if (ind.config.visualization === 'chart' || !ind.config.groupBy) return;
      const label = groupedSeries.get(ind.id)?.find(p => p.key === ind.config.groupValue)?.label;
      if (label) map.set(ind.id, label);
    });
    return map;
  }, [legacyIndicators, groupedSeries]);

  const series = useMemo(() => {
    const map = new Map<string, SeriesPoint[]>();
    legacyIndicators.forEach(ind => {
      if (ind.config.visualization !== 'chart') return;
      map.set(ind.id, groupedSeries.get(ind.id) ?? calculateCustomIndicatorSeries(ind.config, filters, { cards, columns, estimates }));
    });
    return map;
  }, [legacyIndicators, filters, cards, columns, estimates, groupedSeries]);

  // Matriz (multi-set/empilhado) — só pros indicadores tipo Gráfico com "Quebrar por" setado.
  const matrixData = useMemo(() => {
    const map = new Map<string, MatrixData>();
    legacyIndicators.forEach(ind => {
      if (ind.config.visualization !== 'chart' || !ind.config.breakdownBy) return;
      map.set(ind.id, calculateCustomIndicatorMatrix(ind.config, filters, { cards, columns, estimates }));
    });
    return map;
  }, [legacyIndicators, filters, cards, columns, estimates]);

  // Bolha — só pros indicadores tipo Gráfico com os 3 campos (X/Y/Tamanho) setados.
  const bubbleData = useMemo(() => {
    const map = new Map<string, BubbleData>();
    legacyIndicators.forEach(ind => {
      if (ind.config.visualization !== 'chart' || ind.config.chartType !== 'bubble') return;
      map.set(ind.id, calculateCustomIndicatorBubble(ind.config, filters, { cards, columns, estimates }));
    });
    return map;
  }, [legacyIndicators, filters, cards, columns, estimates]);

  // Coordenadas paralelas — só pros indicadores tipo Gráfico com os campos (eixos) setados.
  const parallelData = useMemo(() => {
    const map = new Map<string, ParallelData>();
    legacyIndicators.forEach(ind => {
      if (ind.config.visualization !== 'chart' || ind.config.chartType !== 'parallel') return;
      map.set(ind.id, calculateCustomIndicatorParallel(ind.config, filters, { cards, columns, estimates }));
    });
    return map;
  }, [legacyIndicators, filters, cards, columns, estimates]);

  // Slope — só pros indicadores tipo Gráfico com os 2 pontos (Ponto A/Ponto B) setados.
  const slopeData = useMemo(() => {
    const map = new Map<string, SlopeData>();
    legacyIndicators.forEach(ind => {
      if (ind.config.visualization !== 'chart' || ind.config.chartType !== 'slope') return;
      map.set(ind.id, calculateCustomIndicatorSlope(ind.config, filters, { cards, columns, estimates }));
    });
    return map;
  }, [legacyIndicators, filters, cards, columns, estimates]);

  // Box plot — só pros indicadores tipo Gráfico com o Campo setado.
  const boxPlotData = useMemo(() => {
    const map = new Map<string, BoxPlotData>();
    legacyIndicators.forEach(ind => {
      if (ind.config.visualization !== 'chart' || ind.config.chartType !== 'boxplot') return;
      map.set(ind.id, calculateCustomIndicatorBoxPlot(ind.config, filters, { cards, columns, estimates }));
    });
    return map;
  }, [legacyIndicators, filters, cards, columns, estimates]);

  const handleDelete = async (indicator: CustomIndicator) => {
    if (!confirm(`Excluir o indicador "${indicator.name}"?`)) return;
    try {
      await apiDeleteCustomIndicator(indicator.id);
      setIndicators(prev => prev.filter(i => i.id !== indicator.id));
      toast.success('Indicador excluído');
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao excluir indicador');
    }
  };

  const canManage = (indicator: CustomIndicator) => isAdmin || indicator.createdBy === user?.id;

  // Arrastar reordena a lista visível na hora (inclusive indicadores compartilhados por outra
  // pessoa, só pra você enxergar do seu jeito), mas só persiste posição no banco pros que você
  // pode gerenciar — tentar salvar a posição de um indicador de outra pessoa dá 403 no backend.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = visibleIndicators.findIndex(i => i.id === active.id);
    const newIndex = visibleIndicators.findIndex(i => i.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(visibleIndicators, oldIndex, newIndex);
    const orderedIds = reordered.map(i => i.id);

    setIndicators(prev => {
      const map = new Map(prev.map(i => [i.id, i]));
      const reorderedFull = orderedIds.map((id, idx) => ({ ...map.get(id)!, position: idx }));
      const rest = prev.filter(i => !orderedIds.includes(i.id));
      return [...reorderedFull, ...rest].sort((a, b) => a.position - b.position);
    });

    Promise.all(
      reordered
        .map((indicator, idx) => ({ indicator, idx }))
        .filter(({ indicator }) => canManage(indicator))
        .map(({ indicator, idx }) => apiUpdateCustomIndicator(indicator.id, { position: idx }))
    ).catch((err: any) => toast.error(err?.message ?? 'Erro ao reordenar indicadores'));
  };

  const isLoading = loading || pipelineLoading;

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <PageTitle title="Meus Indicadores" description="Monte indicadores customizados a partir dos dados do Pipeline" />
          <button
            onClick={() => setExplorerOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo indicador
          </button>
        </div>

        <IndicatorFiltersBar filters={filters} onChange={setFilters} segments={segments} />

        {isLoading ? (
          <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">Carregando…</div>
        ) : visibleIndicators.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center gap-3 py-16 text-center">
            <span className="p-3 rounded-full bg-primary/10">
              <Gauge className="w-6 h-6 text-primary" />
            </span>
            <div>
              <p className="text-sm font-medium text-foreground">Nenhum indicador criado ainda</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                Monte um indicador combinando fonte de dado, agregação e visualização — os filtros da barra acima se aplicam a todos.
              </p>
            </div>
            <button
              onClick={() => setExplorerOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Criar meu primeiro indicador
            </button>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={visibleIndicators.map(i => i.id)} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {visibleIndicators.map(indicator => (
                  indicator.config.engine === 'catalog' ? (
                    <CatalogIndicatorCard
                      key={indicator.id}
                      indicator={indicator}
                      source={catalog?.sources.find(s => s.key === indicator.config.catalog?.source)}
                      extraFilters={globalFiltersToCatalog(indicator.config.catalog?.source ?? '', filters, catalog)}
                      canManage={canManage(indicator)}
                      onEdit={() => openModal(indicator)}
                      onDelete={() => handleDelete(indicator)}
                    />
                  ) : (
                    <IndicatorCard
                      key={indicator.id}
                      indicator={indicator}
                      value={values.get(indicator.id) ?? 0}
                      points={series.get(indicator.id) ?? []}
                      matrixData={matrixData.get(indicator.id)}
                      bubbleData={bubbleData.get(indicator.id)}
                      parallelData={parallelData.get(indicator.id)}
                      slopeData={slopeData.get(indicator.id)}
                      boxPlotData={boxPlotData.get(indicator.id)}
                      groupLabel={groupLabels.get(indicator.id)}
                      canManage={canManage(indicator)}
                      onEdit={() => openModal(indicator)}
                      onDelete={() => handleDelete(indicator)}
                    />
                  )
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      {modalMode === 'catalog' ? (
        <CatalogIndicatorModal
          key={modalKey}
          open={modalOpen}
          onOpenChange={setModalOpen}
          onSaved={refresh}
          editing={editing}
        />
      ) : (
        <IndicatorBuilderModal
          key={modalKey}
          open={modalOpen}
          onOpenChange={setModalOpen}
          onSaved={refresh}
          editing={editing}
          canViewFinancial={canViewFinancial}
        />
      )}

      <DataExplorerModal
        open={explorerOpen}
        onOpenChange={setExplorerOpen}
        onSaved={refresh}
      />
    </AppLayout>
  );
}
