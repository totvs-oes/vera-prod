import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X, Maximize, Minimize, StickyNote, Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { ProposalData } from '@/lib/proposal-generators';
import { apiGetBusinessCases, apiRunAnalyticsQuery, apiGetAnalyticsCatalog } from '@/lib/api';
import { buildSlides, type SavedBC, type DeckSlide } from './buildSlides';
import { SlideView } from './DeckSlides';
import { exportDeckPDF } from '@/lib/deck-pdf';
import type { PresentationTemplate } from '@/types/presentation';
import { renderTemplate, collectAppKpis, collectCharts, appKey, chartKey, type ChartPoint } from '@/lib/presentation/renderTemplate';
import { buildTokenContext, type BcMetrics } from '@/lib/presentation/resolveTokens';
import { formatCatalogValue, type FieldUnit } from '@/types/customIndicator';
import type { Aggregation } from '@/types/analytics';
import { BcMetricsComputer } from './useDeckResolution';

const W = 1280;
const H = 720;

interface Props {
  data: ProposalData;
  onClose: () => void;
  // Quando fornecido, apresenta o template do admin (parametrizável); senão, o deck TOTVS padrão.
  template?: PresentationTemplate | null;
}

// Apresentador ao vivo (deck web) — overlay full-viewport, navegação por teclado/clique,
// fullscreen nativo, notas do apresentador e export PDF. Efêmero (monta a partir do ProposalData).
export function ProposalDeck({ data, onClose, template }: Props) {
  // Busca o business case do cliente (por nome) para alimentar o slide financeiro.
  const [bc, setBc] = useState<SavedBC | null>(null);
  useEffect(() => {
    const norm = (x: string) => (x ?? '').trim().toLowerCase();
    apiGetBusinessCases()
      .then((rows: SavedBC[]) => {
        const hit = rows.find((r) => norm(r.clientName) === norm(data.clientName));
        setBc(hit ?? null);
      })
      .catch(() => setBc(null));
  }, [data.clientName]);

  // Métricas de BC (resolvidas por BcMetricsComputer quando há BC) para os tokens bc.* no template.
  const [bcMetrics, setBcMetrics] = useState<BcMetrics | null>(null);

  // KPIs e gráficos de app (dados de BI) — resolvidos no servidor; KPIs formatados pela unidade.
  const [appValues, setAppValues] = useState<Record<string, string>>({});
  const [chartData, setChartData] = useState<Record<string, ChartPoint[]>>({});
  useEffect(() => {
    if (!template) { setAppValues({}); setChartData({}); return; }
    const kpis = collectAppKpis(template);
    const charts = collectCharts(template);
    if (kpis.length === 0 && charts.length === 0) { setAppValues({}); setChartData({}); return; }
    let cancelled = false;
    (async () => {
      let unitOf: (src: string, field: string) => FieldUnit | null = () => null;
      let labelOf: (src: string, field: string, value: unknown) => string = (_s, _f, v) => String(v ?? '—');
      try {
        const cat = await apiGetAnalyticsCatalog();
        unitOf = (src, field) => {
          const f = cat.sources.find((s) => s.key === src)?.fields.find((x) => x.key === field);
          return (f?.unit ?? null) as FieldUnit | null;
        };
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
            outChart[chartKey(c)] = res.mode === 'aggregate' ? res.rows.map((r) => ({ name: labelOf(c.source, c.groupBy, r.key), value: r.value })) : [];
          } catch { outChart[chartKey(c)] = []; }
        }),
      ]);
      if (!cancelled) { setAppValues(outKpi); setChartData(outChart); }
    })();
    return () => { cancelled = true; };
  }, [template]);

  const slides: DeckSlide[] = useMemo(
    () => (template ? renderTemplate(template, buildTokenContext(data, bcMetrics), appValues, chartData) : buildSlides(data, bc)),
    [template, data, bc, bcMetrics, appValues, chartData],
  );
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState(1);
  const [showNotes, setShowNotes] = useState(false);
  const [isFull, setIsFull] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [scale, setScale] = useState(1);
  const [elapsed, setElapsed] = useState(0); // cronômetro da apresentação
  useEffect(() => { const t = setInterval(() => setElapsed((e) => e + 1), 1000); return () => clearInterval(t); }, []);
  const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const containerRef = useRef<HTMLDivElement>(null);

  const total = slides.length;
  const go = useCallback((delta: number) => {
    setDir(delta);
    setIdx((i) => Math.max(0, Math.min(total - 1, i + delta)));
  }, [total]);

  // Escala o palco 1280×720 para caber na viewport mantendo 16:9.
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    const onFs = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else containerRef.current?.requestFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
      else if (e.key === 'Escape') { if (!document.fullscreenElement) onClose(); }
      else if (e.key === 'n' || e.key === 'N') setShowNotes((s) => !s);
      else if (e.key === 'f' || e.key === 'F') toggleFull();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose, toggleFull]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const safe = (data.clientName || 'proposta').replace(/[^\w.-]+/g, '-').slice(0, 40);
      await exportDeckPDF(slides, `apresentacao-${safe}-${new Date().toISOString().slice(0, 10)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao exportar PDF');
    } finally {
      setExporting(false);
    }
  };

  const slide = slides[idx];

  return createPortal(
    <div ref={containerRef} className="fixed inset-0 z-50 bg-slate-950 flex items-center justify-center overflow-hidden">
      {template && bc && <BcMetricsComputer bc={bc} onReady={setBcMetrics} />}
      {/* Palco 16:9 escalado */}
      <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'center center' }} className="relative shadow-2xl">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={slide.id}
            custom={dir}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -40 }}
            transition={{ duration: 0.22 }}
            className="absolute inset-0"
          >
            <SlideView slide={slide} />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Zonas de clique para navegar */}
      <button aria-label="Anterior" className="absolute left-0 top-0 h-full w-1/4 cursor-w-resize" onClick={() => go(-1)} />
      <button aria-label="Próximo" className="absolute right-0 top-0 h-full w-1/4 cursor-e-resize" onClick={() => go(1)} />

      {/* Barra de controles */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-slate-900/90 border border-white/10 px-2 py-1.5 text-white backdrop-blur">
        <button onClick={() => go(-1)} disabled={idx === 0} className="p-2 rounded-full hover:bg-white/10 disabled:opacity-30" aria-label="Anterior"><ChevronLeft className="w-4 h-4" /></button>
        <span className="px-2 text-xs tabular-nums">{idx + 1} / {total}</span>
        <button onClick={() => go(1)} disabled={idx === total - 1} className="p-2 rounded-full hover:bg-white/10 disabled:opacity-30" aria-label="Próximo"><ChevronRight className="w-4 h-4" /></button>
        <span className="mx-1 w-px h-5 bg-white/15" />
        <button onClick={() => setShowNotes((s) => !s)} className={`p-2 rounded-full hover:bg-white/10 ${showNotes ? 'text-indigo-300' : ''}`} title="Notas (N)" aria-label="Notas"><StickyNote className="w-4 h-4" /></button>
        <button onClick={toggleFull} className="p-2 rounded-full hover:bg-white/10" title="Tela cheia (F)" aria-label="Tela cheia">{isFull ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}</button>
        <button onClick={handleExport} disabled={exporting} className="p-2 rounded-full hover:bg-white/10 disabled:opacity-50" title="Exportar PDF" aria-label="Exportar PDF">{exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}</button>
        <span className="mx-1 w-px h-5 bg-white/15" />
        <button onClick={() => setElapsed(0)} className="px-2 py-2 rounded-full hover:bg-white/10 text-xs tabular-nums" title="Tempo (clique para zerar)">{fmtTime(elapsed)}</button>
        <span className="mx-1 w-px h-5 bg-white/15" />
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" title="Fechar (Esc)" aria-label="Fechar"><X className="w-4 h-4" /></button>
      </div>

      {/* Progresso */}
      <div className="absolute top-0 left-0 h-1 bg-indigo-500 transition-all" style={{ width: `${((idx + 1) / total) * 100}%` }} />

      {/* Notas do apresentador */}
      {showNotes && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 w-[640px] max-w-[90vw] rounded-lg bg-slate-900/95 border border-white/10 text-white px-4 py-3 backdrop-blur">
          <p className="text-[11px] uppercase tracking-wide text-indigo-300 mb-1">Notas do apresentador</p>
          <p className="text-sm leading-relaxed">{slide.notes || '—'}</p>
        </div>
      )}
    </div>,
    document.body,
  );
}
