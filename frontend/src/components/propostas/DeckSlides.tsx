import {
  ResponsiveContainer, ScatterChart, Scatter, BarChart, Bar, XAxis, YAxis, ZAxis,
  CartesianGrid, Tooltip, Cell, LabelList, LineChart, Line, PieChart, Pie, Legend,
} from 'recharts';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import type { DeckSlide } from './buildSlides';
import type { ResolvedBlock } from '@/lib/presentation/renderTemplate';
import type { TextStyle } from '@/types/presentation';
import { POLY_POINTS, isPolyShape, type ShapeKind } from '@/lib/presentation/shapes';
import { cssGradient, svgGradientCoords } from '@/lib/presentation/gradient';

// Estilo de texto do bloco (fonte/tamanho/cor/negrito), com defaults por tipo.
const txtStyle = (st: TextStyle | undefined, defSize: number, defBold: boolean): React.CSSProperties => ({
  fontFamily: st?.font || undefined,
  fontSize: st?.size ?? defSize,
  color: st?.color || undefined,
  fontWeight: (st?.bold ?? defBold) ? 700 : 400,
});
import { useCalculations } from '@/hooks/useCalculations';
import type { Premises, Automation, RecurringCost } from '@/types/businessCase';

// Paleta do template TOTVS (slides de dados). Fundo teal-navy, bordas ciano, valores amarelo-limão.
const BG = '#0A2731';
const BG2 = '#0E3B49';
const PANEL = 'rgba(43,196,222,0.07)';
const LINE = 'rgba(43,196,222,0.35)';
const INK = '#F2FBFD';
const MUTED = '#9FC2CC';
const CYAN = '#2BC4DE';
const LIME = '#CDEB45';

const brl = (v: number) => (Number.isFinite(v) ? v : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

function DarkFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="w-full h-full flex flex-col" style={{ background: `linear-gradient(135deg, ${BG} 0%, ${BG2} 100%)`, color: INK }}>
      <div className="px-14 pt-10 pb-4 flex items-center justify-between">
        <h2 className="text-3xl font-bold leading-tight">{title}</h2>
        <span className="text-sm font-semibold tracking-widest" style={{ color: MUTED }}>TOTVS</span>
      </div>
      <div className="flex-1 min-h-0 px-14 pb-8">{children}</div>
    </div>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl px-4 py-3" style={{ background: PANEL, border: `1.5px solid ${LINE}` }}>
      <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: MUTED }}>{label}</p>
      <p className="text-2xl font-extrabold mt-1" style={{ color: LIME }}>{value}</p>
      {sub && <p className="text-[10px] mt-0.5" style={{ color: MUTED }}>{sub}</p>}
    </div>
  );
}

export function SlideView({ slide }: { slide: DeckSlide }) {
  const d = slide.data as any;

  switch (slide.kind) {
    // Slide institucional — imagem exportada do template (idêntico).
    case 'image':
      return <img src={d.src} alt={slide.title} className="w-full h-full object-cover" style={{ background: BG }} draggable={false} />;

    case 'priorization': {
      const paybackColor = (p: number) => (p <= 12 ? '#67E8A9' : p <= 24 ? LIME : '#FB7185');
      return (
        <DarkFrame title={slide.title}>
          <div className="h-full flex flex-col gap-4">
            <div className="grid grid-cols-4 gap-3">
              {(d.kpis as { label: string; value: string; sub?: string }[]).map((k, i) => <KpiCard key={i} {...k} />)}
            </div>
            <div className="flex-1 min-h-0 grid grid-cols-[1fr_1fr] gap-6">
              <div className="rounded-xl p-3" style={{ background: PANEL, border: `1.5px solid ${LINE}` }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 6, right: 16, bottom: 20, left: 4 }}>
                    <CartesianGrid stroke={LINE} />
                    <XAxis type="number" dataKey="esforco" unit="h" tick={{ fontSize: 11, fill: MUTED }}
                      label={{ value: 'Esforço (horas)', position: 'insideBottom', offset: -8, fill: MUTED, fontSize: 11 }} />
                    <YAxis type="number" dataKey="retorno" tick={{ fontSize: 10, fill: MUTED }}
                      tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} width={56} />
                    <ZAxis range={[110, 110]} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(v: number, n: string) => (n === 'retorno' ? brl(v) : `${v}h`)} />
                    <Scatter data={d.points} isAnimationActive={false}>
                      {(d.points as { payback: number }[]).map((p, i) => <Cell key={i} fill={paybackColor(p.payback)} />)}
                      <LabelList dataKey="name" position="top" style={{ fill: INK, fontSize: 9 }} />
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              <div className="rounded-xl overflow-hidden" style={{ background: PANEL, border: `1.5px solid ${LINE}` }}>
                <table className="w-full text-sm">
                  <thead><tr style={{ color: CYAN }} className="text-left">
                    <th className="px-3 py-2 font-bold">Rank</th><th className="px-2 py-2 font-bold">Automação</th>
                    <th className="px-2 py-2 font-bold text-right">Esforço</th><th className="px-3 py-2 font-bold text-right">Ganho anual</th>
                  </tr></thead>
                  <tbody>
                    {(d.rank as { pos: string; nome: string; esforco: string; ganho: string }[]).slice(0, 9).map((r, i) => (
                      <tr key={i} style={{ background: i % 2 ? 'rgba(43,196,222,0.06)' : 'transparent' }}>
                        <td className="px-3 py-1.5 font-bold" style={{ color: CYAN }}>{r.pos}</td>
                        <td className="px-2 py-1.5 truncate max-w-[220px]">{r.nome}</td>
                        <td className="px-2 py-1.5 text-right" style={{ color: LIME }}>{r.esforco}</td>
                        <td className="px-3 py-1.5 text-right font-bold" style={{ color: LIME }}>{r.ganho}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </DarkFrame>
      );
    }

    case 'bc':
      return (
        <DarkFrame title={slide.title}>
          {d.bc ? <BusinessCaseSlide bc={d.bc} /> : <p className="text-lg" style={{ color: MUTED }}>Nenhum business case cadastrado para este cliente.</p>}
        </DarkFrame>
      );

    case 'investment':
      return (
        <DarkFrame title={slide.title}>
          <div className="h-full grid grid-cols-[1fr_1.2fr] gap-8">
            <div className="flex flex-col gap-4 justify-center">
              <div className="rounded-xl p-6" style={{ background: PANEL, border: `1.5px solid ${LINE}` }}>
                <p className="text-sm font-semibold uppercase tracking-wide" style={{ color: MUTED }}>Setup · desenvolvimento</p>
                <p className="text-4xl font-extrabold mt-1" style={{ color: LIME }}>{d.setup}</p>
                <p className="text-xs mt-2" style={{ color: MUTED }}>Parcelável em até 3x</p>
              </div>
              <div className="rounded-xl p-6" style={{ background: PANEL, border: `1.5px solid ${LINE}` }}>
                <p className="text-sm font-semibold uppercase tracking-wide" style={{ color: MUTED }}>Pacote agentes · recorrente/mês</p>
                <p className="text-4xl font-extrabold mt-1" style={{ color: LIME }}>{d.recorrente}</p>
                <p className="text-xs mt-2" style={{ color: MUTED }}>Plataforma, tokens e sustentação · contrato 24 meses</p>
              </div>
            </div>
            <div className="rounded-xl overflow-auto" style={{ background: PANEL, border: `1.5px solid ${LINE}` }}>
              <table className="w-full text-sm">
                <thead><tr style={{ color: CYAN }} className="text-left">
                  <th className="px-3 py-2 font-bold">Agente</th><th className="px-2 py-2 font-bold text-right">Setup</th><th className="px-3 py-2 font-bold text-right">Recorrente</th>
                </tr></thead>
                <tbody>
                  {(d.rows as { nome: string; setup: string; recorrente: string }[]).map((r, i) => (
                    <tr key={i} style={{ background: i % 2 ? 'rgba(43,196,222,0.06)' : 'transparent' }}>
                      <td className="px-3 py-1.5 truncate max-w-[220px]">{r.nome}</td>
                      <td className="px-2 py-1.5 text-right">{r.setup}</td>
                      <td className="px-3 py-1.5 text-right font-bold" style={{ color: LIME }}>{r.recorrente}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </DarkFrame>
      );

    // Agentes Identificados — fundo claro + fluxo de atividades (lime→ciano), como o template.
    case 'agents':
      return (
        <div className="w-full h-full flex flex-col bg-white" style={{ color: '#0A2731' }}>
          <div className="px-14 pt-10 pb-3 flex items-center justify-between">
            <h2 className="text-3xl font-bold">{slide.title}</h2>
            <div className="flex items-center gap-4 text-sm" style={{ color: '#64748B' }}>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full" style={{ background: '#B6E04A' }} /> IA</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border border-slate-400" /> Permanece Manual</span>
            </div>
          </div>
          <div className="flex-1 min-h-0 px-14 py-4 flex flex-col justify-center gap-7">
            {(d.agents as { nome: string; tipo: string; atividades: string[] }[]).map((a, ai) => (
              <div key={ai}>
                <p className="text-xl font-bold mb-3">{a.nome}</p>
                <div className="flex items-center gap-1.5">
                  {a.atividades.length === 0 && <span className="text-sm text-slate-400">—</span>}
                  {a.atividades.map((t, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <div className="w-[120px] h-[72px] rounded-lg flex items-center justify-center text-center px-2 text-[11px] font-medium text-slate-800 shadow-sm"
                        style={{ background: 'linear-gradient(135deg, #C6E86B 0%, #5FD3E0 100%)' }}>
                        {t}
                      </div>
                      {i < a.atividades.length - 1 && <ArrowRight className="w-4 h-4 shrink-0 text-slate-400" />}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    // Slide montado pelo admin (template parametrizável) — fundo opcional + blocos resolvidos.
    case 'blocks':
      return <BlocksSlide slide={slide} />;

    default:
      return <DarkFrame title={slide.title}><div /></DarkFrame>;
  }
}

// Formatação inline por trecho: **negrito** e *itálico* dentro do texto de um bloco.
function renderInline(text: string): ReactNode {
  if (!text) return text;
  const re = /(\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  const out: ReactNode[] = [];
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[2] != null) out.push(<strong key={k++}>{m[2]}</strong>);
    else out.push(<em key={k++}>{m[3]}</em>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out.length ? out : text;
}

function BlocksSlide({ slide }: { slide: DeckSlide }) {
  const d = slide.data as any;
  const dark = d.theme !== 'light';
  const ink = dark ? INK : '#0A2731';
  const muted = dark ? MUTED : '#64748B';
  const line = dark ? LINE : '#E2E8F0';
  const panel = dark ? PANEL : '#F1F5F9';
  // Fundo: URL/arquivo (data:/http/caminho) é imagem; qualquer outra string é CSS (cor ou gradiente).
  const bgStr = d.background as string | null;
  const bgIsImage = !!bgStr && /^(data:|https?:|\/)/.test(bgStr);
  const bgIsColor = !!bgStr && !bgIsImage;
  const bg = bgIsColor ? bgStr : (dark ? `linear-gradient(135deg, ${BG} 0%, ${BG2} 100%)` : '#FFFFFF');
  const accent = (d.accent as string) || (dark ? LIME : CYAN); // cor de destaque da marca (template)
  const blocks = (d.blocks ?? []) as ResolvedBlock[];

  const renderContent = (b: ResolvedBlock) => {
    if (b.type === 'heading') return <h2 className={`leading-tight ${b.align === 'center' ? 'text-center' : ''}`} style={{ ...txtStyle(b.textStyle, 48, true), whiteSpace: 'pre-line' }}>{renderInline(b.text ?? '')}</h2>;
    if (b.type === 'richText') return (
      <div className={`space-y-2 leading-relaxed ${b.align === 'center' ? 'text-center' : ''}`} style={txtStyle(b.textStyle, 24, false)}>
        {String(b.text ?? '').split('\n').map((l, i) => <p key={i}>{l ? renderInline(l) : ' '}</p>)}
      </div>
    );
    if (b.type === 'bullets') return (
      <ul className="space-y-2.5" style={txtStyle(b.textStyle, 24, false)}>
        {(b.items ?? []).map((t, i) => <li key={i} className="flex gap-3"><span style={{ color: accent }}>▹</span><span>{renderInline(t)}</span></li>)}
      </ul>
    );
    if (b.type === 'kpiGrid') return (
      <div className="grid grid-cols-4 gap-4">
        {(b.kpis ?? []).map((k, i) => (
          <div key={i} className="rounded-xl px-4 py-3" style={{ background: panel, border: `1.5px solid ${line}` }}>
            <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: muted }}>{k.label}</p>
            <p className="text-2xl font-extrabold mt-1" style={{ color: accent }}>{k.value}</p>
          </div>
        ))}
      </div>
    );
    if (b.type === 'table') {
      const tLine = b.lineColor || line;      // cor das linhas (configurável)
      const colW = b.colW ?? [];
      const rowH = b.rowH;                     // altura mínima das linhas (px)
      return (
        <div className="rounded-xl overflow-hidden" style={{ background: panel, border: `1.5px solid ${tLine}` }}>
          <table className="w-full text-base" style={{ tableLayout: colW.some((w) => w) ? 'fixed' : 'auto' }}>
            {colW.some((w) => w) && <colgroup>{(b.headers ?? []).map((_, i) => <col key={i} style={colW[i] ? { width: colW[i] } : undefined} />)}</colgroup>}
            <thead><tr className="text-left" style={{ height: rowH }}>
              {(b.headers ?? []).map((h, i) => <th key={i} className="px-3 py-2 font-bold align-middle" style={{ color: accent }}>{h}</th>)}
            </tr></thead>
            <tbody>
              {(b.rows ?? []).slice(0, 10).map((row, ri) => (
                <tr key={ri} style={{ borderTop: `1px solid ${tLine}`, height: rowH }}>
                  {row.map((cell, ci) => <td key={ci} className="px-3 py-1.5 align-middle">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (b.type === 'loopCards') return (
      <div className="grid grid-cols-3 gap-4 content-start">
        {(b.cards ?? []).slice(0, 9).map((card, ci) => (
          <div key={ci} className="rounded-xl px-4 py-3" style={{ background: panel, border: `1.5px solid ${line}` }}>
            {card[0] && <p className="text-base font-bold mb-1" style={{ color: accent }}>{card[0].value}</p>}
            {card.slice(1).map((f, fi) => (
              <p key={fi} className="text-sm flex justify-between gap-2">
                <span style={{ color: muted }}>{f.label}</span><span className="font-semibold">{f.value}</span>
              </p>
            ))}
          </div>
        ))}
      </div>
    );
    if (b.type === 'line') {
      const w = b.pos?.w ?? 100, h = b.pos?.h ?? 100;
      const thick = b.box?.borderWidth || 3;
      const col = b.box?.fill || accent;
      // Orientação explícita; sem ela, infere pela proporção da caixa (retrocompatível).
      const dir = b.lineDir ?? (w >= h ? 'h' : 'v');
      const pts: Record<string, [number, number, number, number]> = {
        h: [0, h / 2, w, h / 2], v: [w / 2, 0, w / 2, h], d1: [0, 0, w, h], d2: [0, h, w, 0],
      };
      const [x1, y1, x2, y2] = pts[dir] ?? pts.h;
      const grad = b.box?.gradient;
      const gid = `gradln-${b.id}`;
      return (
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: 'block', overflow: 'visible' }}>
          {grad && <defs><linearGradient id={gid} {...svgGradientCoords(grad.angle)}><stop offset="0%" stopColor={grad.from} /><stop offset="100%" stopColor={grad.to} /></linearGradient></defs>}
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={grad ? `url(#${gid})` : col} strokeWidth={thick} strokeLinecap="round" />
        </svg>
      );
    }
    if (b.type === 'shape') {
      const pts = POLY_POINTS[b.shapeKind as ShapeKind];
      if (!pts) return null; // rect/ellipse: o visual é a própria caixa (box)
      const bw = b.box?.borderWidth;
      const grad = b.box?.gradient;
      const gid = `grad-${b.id}`;
      return (
        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ display: 'block' }}>
          {grad && <defs><linearGradient id={gid} {...svgGradientCoords(grad.angle)}><stop offset="0%" stopColor={grad.from} /><stop offset="100%" stopColor={grad.to} /></linearGradient></defs>}
          <polygon points={pts} fill={grad ? `url(#${gid})` : (b.box?.fill || accent)} stroke={bw ? (b.box?.borderColor || '#000000') : 'none'} strokeWidth={bw || 0} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      );
    }
    if (b.type === 'image' && b.src) return <img src={b.src} alt="" className="max-h-full max-w-full object-contain mx-auto" draggable={false} />;
    if (b.type === 'chart') {
      const data = b.chart ?? [];
      const kind = b.chartKind ?? 'bar';
      const PIE = ['#2BC4DE', '#CDEB45', '#F59E0B', '#A78BFA', '#34D399', '#FB7185', '#60A5FA', '#F472B6'];
      return (
        <div className="w-full h-full">
          {data.length === 0 ? <p className="text-center text-sm" style={{ color: muted }}>Sem dados.</p> : (
            <ResponsiveContainer width="100%" height="100%">
              {kind === 'pie' ? (
                <PieChart>
                  <Pie data={data} dataKey="value" nameKey="name" outerRadius="80%" isAnimationActive={false} label>
                    {data.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
                  </Pie>
                  <Legend wrapperStyle={{ fontSize: 12 }} /><Tooltip />
                </PieChart>
              ) : kind === 'line' ? (
                <LineChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
                  <CartesianGrid stroke={line} strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: muted }} /><YAxis tick={{ fontSize: 11, fill: muted }} width={56} /><Tooltip />
                  <Line type="monotone" dataKey="value" stroke={accent} strokeWidth={3} dot isAnimationActive={false} />
                </LineChart>
              ) : (
                <BarChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
                  <CartesianGrid stroke={line} strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: muted }} /><YAxis tick={{ fontSize: 11, fill: muted }} width={56} /><Tooltip />
                  <Bar dataKey="value" fill={accent} isAnimationActive={false} radius={[4, 4, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          )}
        </div>
      );
    }
    return null;
  };

  const flowed = blocks.filter((b) => !b.pos);
  const positioned = blocks.filter((b) => b.pos);

  const footer = d.footer as { text?: string; showNumber?: boolean; logo?: string | null; number?: number; total?: number } | null;
  return (
    <div className="w-full h-full relative overflow-hidden" style={{ background: bg, color: ink, fontFamily: d.font || undefined }}>
      {bgIsImage && <img src={bgStr} alt="" className="absolute inset-0 w-full h-full object-cover" draggable={false} />}
      {flowed.length > 0 && (
        <div className="relative w-full h-full flex flex-col justify-center gap-5 px-16 py-12">
          {flowed.map((b) => (
            <div key={b.id} style={b.type === 'chart' ? { height: 320, width: '100%' } : undefined}>{renderContent(b)}</div>
          ))}
        </div>
      )}
      {positioned.map((b) => {
        const bx = b.box;
        const isText = b.type === 'heading' || b.type === 'richText' || b.type === 'bullets';
        // Formas poligonais e linha desenham o próprio preenchimento/borda — a caixa não aplica.
        const drawsOwn = b.type === 'line' || (b.type === 'shape' && isPolyShape(b.shapeKind));
        return (
          <div key={b.id} className={isText ? 'absolute' : 'absolute overflow-hidden'} style={{
            left: b.pos!.x, top: b.pos!.y, width: b.pos!.w, height: b.pos!.h,
            background: drawsOwn ? undefined : (bx?.gradient ? cssGradient(bx.gradient) : (bx?.fill ?? b.textStyle?.bg)),
            border: !drawsOwn && bx?.borderWidth ? `${bx.borderWidth}px solid ${bx.borderColor || '#000000'}` : undefined,
            borderRadius: b.shapeKind === 'ellipse' ? '50%' : (!drawsOwn && bx?.radius ? bx.radius : undefined),
            boxShadow: bx?.shadow ? '0 8px 24px rgba(0,0,0,0.28)' : undefined,
            opacity: bx?.opacity != null ? bx.opacity : undefined,
            transform: b.rotation ? `rotate(${b.rotation}deg)` : undefined,
          }}>
            {renderContent(b)}
          </div>
        );
      })}
      {footer && (footer.text || footer.showNumber || footer.logo) && (
        <div className="absolute left-0 right-0 bottom-0 px-12 py-2.5 flex items-center justify-between text-sm" style={{ color: muted }}>
          <div className="flex items-center gap-2 min-w-0">
            {footer.logo && <img src={footer.logo} alt="" className="h-6 object-contain" draggable={false} />}
            <span className="truncate">{footer.text}</span>
          </div>
          {footer.showNumber && <span className="tabular-nums shrink-0">{footer.number} / {footer.total}</span>}
        </div>
      )}
    </div>
  );
}

// Slide de Business Case — mesmo motor da tela de BC (useCalculations) com o BC do cliente.
function BusinessCaseSlide({ bc }: { bc: any }) {
  const { annualSummaries, metrics } = useCalculations(
    bc.premises as Premises,
    bc.automations as Automation[],
    bc.recurringCosts as RecurringCost[],
    Number(bc.perpetuityGrowth ?? 0.02),
  );
  const cards = [
    ['VPL 3 anos', brl(metrics.npv3)],
    ['VPL 5 anos', brl(metrics.npv5)],
    ['VPL 7 anos', brl(metrics.npv7)],
    ['TIR anual', metrics.irr != null ? `${(metrics.irr * 100).toFixed(1)}%` : '—'],
    ['Payback', metrics.paybackMonths != null ? `${metrics.paybackMonths}m` : '—'],
    ['Economia total', brl(metrics.totalCostSavings)],
  ] as [string, string][];
  const chart = annualSummaries.map((a) => ({ ano: `Ano ${a.yearIndex + 1}`, acumulado: Math.round(a.cumulativeDiscountedCashFlow) }));
  return (
    <div className="h-full grid grid-cols-2 gap-8">
      <div className="grid grid-cols-2 gap-4 content-center">
        {cards.map(([l, v], i) => <KpiCard key={i} label={l} value={v} />)}
      </div>
      <div className="min-h-0 flex flex-col">
        <p className="text-base font-semibold mb-2" style={{ color: MUTED }}>Fluxo de caixa descontado acumulado</p>
        <div className="flex-1 min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
              <CartesianGrid stroke={LINE} strokeDasharray="3 3" />
              <XAxis dataKey="ano" tick={{ fontSize: 11, fill: MUTED }} />
              <YAxis tick={{ fontSize: 10, fill: MUTED }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} width={56} />
              <Tooltip formatter={(v: number) => brl(v)} />
              <Bar dataKey="acumulado" isAnimationActive={false} radius={[4, 4, 0, 0]}>
                {chart.map((c, i) => <Cell key={i} fill={c.acumulado >= 0 ? LIME : '#FB7185'} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
