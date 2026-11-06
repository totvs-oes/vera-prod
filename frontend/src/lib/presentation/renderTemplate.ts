import type { PresentationTemplate, Block, AppKpi, ChartSpec, TextStyle, BoxStyle } from '@/types/presentation';
import type { DeckSlide } from '@/components/propostas/buildSlides';
import { resolveText, type TokenContext } from './resolveTokens';

// Chaves estáveis para casar valores já resolvidos (KPI de app e gráfico de BI).
export const appKey = (a: AppKpi) => `${a.source}|${a.aggregation}|${a.measure ?? ''}`;
export const chartKey = (c: ChartSpec) => `${c.source}|${c.aggregation ?? ''}|${c.measure ?? ''}|${c.groupBy ?? ''}`;

export interface ChartPoint { name: string; value: number }

// Interpreta um PresentationTemplate + contexto de tokens em slides prontos (kind 'blocks') para o
// apresentador (SlideView). Resolve todos os tokens; blocos de tabela com loop "estimativas" viram
// uma linha por automação.

export interface ResolvedBlock {
  id: string;
  type: Block['type'];
  align?: 'left' | 'center';
  text?: string;
  items?: string[];
  kpis?: { label: string; value: string }[];
  headers?: string[];
  rows?: string[][];
  cards?: { label: string; value: string }[][]; // loopCards: um card por item, cada card com campos
  src?: string;
  chart?: ChartPoint[];
  chartKind?: 'bar' | 'line' | 'pie';
  pos?: { x: number; y: number; w: number; h: number };
  rotation?: number;             // rotação em graus (horário) em torno do centro
  textStyle?: TextStyle;
  box?: BoxStyle;
  shapeKind?: string;
  lineDir?: 'h' | 'v' | 'd1' | 'd2';
  colW?: (number | undefined)[]; // table: largura por coluna (px), alinhada a `headers`
  rowH?: number;                 // table: altura mínima das linhas (px)
  lineColor?: string;            // table: cor das linhas internas
}

function resolveBlock(b: Block, ctx: TokenContext, appValues: Record<string, string>, chartData: Record<string, ChartPoint[]>): ResolvedBlock {
  return { ...resolveBlockInner(b, ctx, appValues, chartData), pos: b.pos, rotation: b.rotation, textStyle: b.style, box: b.box, shapeKind: b.shapeKind, lineDir: b.lineDir, rowH: b.rowH, lineColor: b.tableLineColor };
}

function resolveBlockInner(b: Block, ctx: TokenContext, appValues: Record<string, string>, chartData: Record<string, ChartPoint[]>): ResolvedBlock {
  switch (b.type) {
    case 'heading':
    case 'richText':
      return { id: b.id, type: b.type, align: b.align, text: resolveText(b.text ?? '', ctx) };
    case 'bullets':
      return { id: b.id, type: b.type, items: (b.items ?? []).map((i) => resolveText(i, ctx)) };
    case 'kpiGrid':
      return {
        id: b.id, type: b.type,
        kpis: (b.kpis ?? []).map((k) => ({
          label: k.label,
          value: k.app ? (appValues[appKey(k.app)] ?? '…') : resolveText(k.token ?? '', ctx),
        })),
      };
    case 'table': {
      const cols = b.columns ?? [];
      const rows = b.loop === 'estimativas'
        ? ctx.estimativas.map((item) => cols.map((c) => resolveText(c.token, ctx, item)))
        : [];
      return { id: b.id, type: b.type, headers: cols.map((c) => c.label), rows, colW: cols.map((c) => c.width) };
    }
    case 'loopCards': {
      const cols = b.columns ?? [];
      const cards = ctx.estimativas.map((item) => cols.map((c) => ({ label: c.label, value: resolveText(c.token, ctx, item) })));
      return { id: b.id, type: b.type, cards };
    }
    case 'image':
      return { id: b.id, type: b.type, src: b.src };
    case 'chart': {
      if (!b.chart) return { id: b.id, type: b.type, chart: [] };
      const chartKind = b.chart.kind ?? 'bar';
      if (b.chart.source === 'estimativas') {
        const metric = b.chart.metric ?? 'roi';
        return { id: b.id, type: b.type, chartKind, chart: ctx.estimativasChart.map((e) => ({ name: e.name, value: (e as unknown as Record<string, number>)[metric] ?? 0 })) };
      }
      return { id: b.id, type: b.type, chartKind, chart: chartData[chartKey(b.chart)] ?? [] };
    }
    default:
      return { id: b.id, type: b.type };
  }
}

// Um valor é "vazio" se é string vazia, placeholder (—/…) ou um token não resolvido.
const isEmptyVal = (v: string) => !v || v === '—' || v === '…' || v.includes('{{');

// Decide se um bloco condicional deve ser ocultado dado o contexto resolvido.
function blockHidden(b: Block, ctx: TokenContext, appValues: Record<string, string>): boolean {
  if (b.showIf && isEmptyVal(resolveText(b.showIf, ctx, ctx.estimativas[0]))) return true;
  if (!b.hideWhenEmpty) return false;
  switch (b.type) {
    case 'heading':
    case 'richText': return isEmptyVal(resolveText(b.text ?? '', ctx));
    case 'bullets': return (b.items ?? []).every((i) => isEmptyVal(resolveText(i, ctx)));
    case 'kpiGrid': return (b.kpis ?? []).every((k) => k.app ? isEmptyVal(appValues[appKey(k.app)] ?? '') : isEmptyVal(resolveText(k.token ?? '', ctx)));
    case 'table':
    case 'loopCards': return ctx.estimativas.length === 0;
    case 'chart': return b.chart?.source === 'estimativas' ? ctx.estimativasChart.length === 0 : false;
    default: return false;
  }
}

export function renderTemplate(
  template: PresentationTemplate,
  ctx: TokenContext,
  appValues: Record<string, string> = {},
  chartData: Record<string, ChartPoint[]> = {},
): DeckSlide[] {
  const total = template.slides.length;
  const footerText = template.footer?.text ? resolveText(template.footer.text, ctx) : '';
  return template.slides.map((sl, i) => ({
    id: sl.id,
    kind: 'blocks',
    title: sl.title ?? '',
    notes: resolveText(sl.notes ?? '', ctx),
    data: {
      theme: sl.theme,
      accent: template.accent ?? null,
      font: template.font ?? null,
      background: sl.background ?? null,
      footer: template.footer ? { text: footerText, showNumber: !!template.footer.showNumber, logo: template.footer.logo ?? null, number: i + 1, total } : null,
      blocks: sl.blocks.filter((b) => !blockHidden(b, ctx, appValues)).map((b) => resolveBlock(b, ctx, appValues, chartData)),
    },
  }));
}

// Coleta todos os KPIs de app (consultas de BI) distintos de um template.
export function collectAppKpis(template: PresentationTemplate): AppKpi[] {
  const map = new Map<string, AppKpi>();
  template.slides.forEach((sl) => sl.blocks.forEach((b) => {
    if (b.type === 'kpiGrid') (b.kpis ?? []).forEach((k) => { if (k.app) map.set(appKey(k.app), k.app); });
  }));
  return [...map.values()];
}

// Coleta todos os gráficos de BI distintos de um template.
export function collectCharts(template: PresentationTemplate): ChartSpec[] {
  const map = new Map<string, ChartSpec>();
  template.slides.forEach((sl) => sl.blocks.forEach((b) => {
    if (b.type === 'chart' && b.chart && b.chart.source !== 'estimativas') map.set(chartKey(b.chart), b.chart);
  }));
  return [...map.values()];
}
