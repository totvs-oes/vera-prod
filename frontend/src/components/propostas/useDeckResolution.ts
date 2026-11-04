import { useEffect, useMemo, useState } from 'react';
import { apiGetBusinessCases, apiRunAnalyticsQuery, apiGetAnalyticsCatalog } from '@/lib/api';
import type { SavedBC } from './buildSlides';
import type { PresentationTemplate } from '@/types/presentation';
import { collectAppKpis, collectCharts, appKey, chartKey, type ChartPoint } from '@/lib/presentation/renderTemplate';
import type { BcMetrics } from '@/lib/presentation/resolveTokens';
import { formatCatalogValue, type FieldUnit } from '@/types/customIndicator';
import type { Aggregation } from '@/types/analytics';
import { useCalculations } from '@/hooks/useCalculations';
import type { Premises, Automation, RecurringCost } from '@/types/businessCase';

// Reaproveitado pelo apresentador (ProposalDeck) e pelo preview do editor (Apresentações).

// Calcula as métricas do BC do cliente (só montado quando há BC real, com premissas completas —
// chamar useCalculations com premissas falsas quebra o hook). Reporta ao pai via onReady.
export function BcMetricsComputer({ bc, onReady }: { bc: SavedBC; onReady: (m: BcMetrics) => void }) {
  const { metrics } = useCalculations(
    bc.premises as unknown as Premises,
    bc.automations as unknown as Automation[],
    bc.recurringCosts as unknown as RecurringCost[],
    Number(bc.perpetuityGrowth ?? 0.02),
  );
  useEffect(() => {
    onReady({ npv3: metrics.npv3, npv5: metrics.npv5, npv7: metrics.npv7, irr: metrics.irr, paybackMonths: metrics.paybackMonths, totalCostSavings: metrics.totalCostSavings });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metrics]);
  return null;
}

// Busca o business case do cliente (casado por nome).
export function useClientBc(clientName?: string): SavedBC | null {
  const [bc, setBc] = useState<SavedBC | null>(null);
  useEffect(() => {
    if (!clientName) { setBc(null); return; }
    const norm = (x: string) => (x ?? '').trim().toLowerCase();
    let cancelled = false;
    apiGetBusinessCases()
      .then((rows: SavedBC[]) => { if (!cancelled) setBc(rows.find((r) => norm(r.clientName) === norm(clientName)) ?? null); })
      .catch(() => { if (!cancelled) setBc(null); });
    return () => { cancelled = true; };
  }, [clientName]);
  return bc;
}

// Resolve KPIs e gráficos de app (BI) de um template via /api/analytics/query. Só re-consulta quando
// as especificações (fontes/agregações/groupBy) mudam — não a cada edição do template.
export function useAppResolution(template: PresentationTemplate | null, enabled = true): { appValues: Record<string, string>; chartData: Record<string, ChartPoint[]> } {
  const [appValues, setAppValues] = useState<Record<string, string>>({});
  const [chartData, setChartData] = useState<Record<string, ChartPoint[]>>({});
  const specsKey = useMemo(() => {
    if (!template || !enabled) return '';
    return JSON.stringify({ k: collectAppKpis(template), c: collectCharts(template) });
  }, [template, enabled]);

  useEffect(() => {
    if (!enabled || !template) { setAppValues({}); setChartData({}); return; }
    const kpis = collectAppKpis(template); const charts = collectCharts(template);
    if (kpis.length === 0 && charts.length === 0) { setAppValues({}); setChartData({}); return; }
    let cancelled = false;
    (async () => {
      let unitOf: (src: string, field: string) => FieldUnit | null = () => null;
      let labelOf: (src: string, field: string, value: unknown) => string = (_s, _f, v) => String(v ?? '—');
      try {
        const cat = await apiGetAnalyticsCatalog();
        unitOf = (src, field) => (cat.sources.find((s) => s.key === src)?.fields.find((x) => x.key === field)?.unit ?? null) as FieldUnit | null;
        labelOf = (src, field, v) => {
          if (v == null || v === '') return '—';
          const f = cat.sources.find((s) => s.key === src)?.fields.find((x) => x.key === field);
          return f?.enumValues?.find((e) => e.value === String(v))?.label ?? String(v);
        };
      } catch { /* sem catálogo */ }

      const outKpi: Record<string, string> = {};
      const outChart: Record<string, ChartPoint[]> = {};
      await Promise.all([
        ...kpis.map(async (k) => {
          try {
            const res = await apiRunAnalyticsQuery({ source: k.source, aggregation: k.aggregation as Aggregation, measure: k.aggregation === 'count' ? null : k.measure, mode: 'aggregate' });
            const value = res.mode === 'aggregate' ? (res.rows[0]?.value ?? 0) : 0;
            const unit = k.aggregation === 'count' ? 'count' : (k.measure ? unitOf(k.source, k.measure) : null);
            outKpi[appKey(k)] = formatCatalogValue(unit, k.aggregation as Aggregation, value);
          } catch { outKpi[appKey(k)] = '—'; }
        }),
        ...charts.map(async (c) => {
          try {
            const res = await apiRunAnalyticsQuery({ source: c.source, aggregation: c.aggregation as Aggregation, measure: c.aggregation === 'count' ? null : c.measure, groupBy: c.groupBy, mode: 'aggregate' });
            outChart[chartKey(c)] = res.mode === 'aggregate' ? res.rows.map((r) => ({ name: labelOf(c.source, c.groupBy ?? '', r.key), value: r.value })) : [];
          } catch { outChart[chartKey(c)] = []; }
        }),
      ]);
      if (!cancelled) { setAppValues(outKpi); setChartData(outChart); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specsKey, enabled]);

  return { appValues, chartData };
}
