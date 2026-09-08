import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Gauge } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { PageTitle } from '@/components/PageTitle';
import { useAuth } from '@/context/AuthContext';
import { usePipeline } from '@/context/PipelineContext';
import { apiGetCustomIndicators, apiDeleteCustomIndicator, apiGetEstimates } from '@/lib/api';
import { CustomIndicator, COLOR_CLASSES, ColorOption, formatIndicatorValue } from '@/types/customIndicator';
import { INDICATOR_ICONS } from '@/lib/custom-indicator-icons';
import { calculateCustomIndicator, calculateCustomIndicatorSeries, SeriesPoint } from '@/lib/custom-indicator-engine';
import { IndicatorBuilderModal } from '@/components/indicadores/IndicatorBuilderModal';
import { IndicatorChart } from '@/components/indicadores/IndicatorChart';
import { cn } from '@/lib/utils';

export default function Indicadores() {
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canViewFinancial = isAdmin || can('painel_executivo');
  const { cards, columns, loading: pipelineLoading } = usePipeline();

  const [indicators, setIndicators] = useState<CustomIndicator[]>([]);
  const [estimates, setEstimates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomIndicator | null>(null);
  // O modal só lê `editing` na primeira montagem (useState inicial) — sem isso, abrir "Novo
  // indicador" depois de editar (ou criar) outro reaproveita a instância e mostra os valores
  // antigos. Trocar a `key` a cada abertura força uma montagem nova com o estado certo.
  const [modalKey, setModalKey] = useState(0);
  const openModal = (indicator: CustomIndicator | null) => {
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

  const needsEstimates = indicators.some(i => i.config.source === 'estimates');
  useEffect(() => {
    if (!needsEstimates || !canViewFinancial) return;
    apiGetEstimates().then(setEstimates).catch(() => toast.error('Erro ao carregar dados financeiros'));
  }, [needsEstimates, canViewFinancial]);

  // Indicadores financeiros só aparecem pra quem tem acesso a dados financeiros — mesma
  // regra usada na Home (canViewFinancial).
  const visibleIndicators = useMemo(
    () => indicators.filter(i => i.config.source !== 'estimates' || canViewFinancial),
    [indicators, canViewFinancial]
  );

  const values = useMemo(() => {
    const map = new Map<string, number>();
    visibleIndicators.forEach(ind => {
      if (ind.config.visualization === 'chart') return;
      map.set(ind.id, calculateCustomIndicator(ind.config, { cards, columns, estimates }));
    });
    return map;
  }, [visibleIndicators, cards, columns, estimates]);

  const series = useMemo(() => {
    const map = new Map<string, SeriesPoint[]>();
    visibleIndicators.forEach(ind => {
      if (ind.config.visualization !== 'chart') return;
      map.set(ind.id, calculateCustomIndicatorSeries(ind.config, { cards, columns, estimates }));
    });
    return map;
  }, [visibleIndicators, cards, columns, estimates]);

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

  const formatValue = (indicator: CustomIndicator, value: number) =>
    formatIndicatorValue(indicator.config.aggregation, indicator.config.field, value);

  const isLoading = loading || pipelineLoading;

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <PageTitle title="Meus Indicadores" description="Monte indicadores customizados a partir dos dados do Pipeline" />
          <button
            onClick={() => openModal(null)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo indicador
          </button>
        </div>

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
                Monte um indicador combinando fonte de dado, agregação e filtros do Pipeline.
              </p>
            </div>
            <button
              onClick={() => openModal(null)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Criar meu primeiro indicador
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleIndicators.map(indicator => {
              const Icon = INDICATOR_ICONS[indicator.icon as keyof typeof INDICATOR_ICONS] ?? Gauge;
              const classes = COLOR_CLASSES[indicator.color as ColorOption] ?? COLOR_CLASSES.primary;
              const isChart = indicator.config.visualization === 'chart';
              const controls = canManage(indicator) && (
                <div className="hidden group-hover:flex items-center gap-1">
                  <button
                    onClick={() => openModal(indicator)}
                    className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors"
                    aria-label="Editar indicador"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(indicator)}
                    className="p-1 rounded text-muted-foreground hover:text-destructive transition-colors"
                    aria-label="Excluir indicador"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );

              if (isChart) {
                const points = series.get(indicator.id) ?? [];
                return (
                  <div key={indicator.id} className="glass-card p-4 space-y-3 group relative sm:col-span-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={cn('inline-flex p-1.5 rounded-md', classes.bg)}>
                          <Icon className={cn('w-3.5 h-3.5', classes.color)} />
                        </span>
                        <p className="text-xs font-medium text-foreground">{indicator.name}</p>
                      </div>
                      {controls}
                    </div>
                    <IndicatorChart
                      chartType={indicator.config.chartType ?? 'bar'}
                      data={points}
                      valueFormatter={v => formatIndicatorValue(indicator.config.aggregation, indicator.config.field, v)}
                    />
                  </div>
                );
              }

              const value = values.get(indicator.id) ?? 0;
              return (
                <div key={indicator.id} className="glass-card p-4 space-y-3 group relative">
                  <div className="flex items-start justify-between">
                    <span className={cn('inline-flex p-2 rounded-lg', classes.bg)}>
                      <Icon className={cn('w-4 h-4', classes.color)} />
                    </span>
                    {controls}
                  </div>
                  <div>
                    <p className="text-xl font-bold text-foreground leading-none">{formatValue(indicator, value)}</p>
                    <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">{indicator.name}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <IndicatorBuilderModal
        key={modalKey}
        open={modalOpen}
        onOpenChange={setModalOpen}
        onSaved={refresh}
        editing={editing}
        canViewFinancial={canViewFinancial}
      />
    </AppLayout>
  );
}
