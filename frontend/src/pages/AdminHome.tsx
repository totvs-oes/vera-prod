import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Settings, ArrowRight, Kanban, Briefcase,
  FileOutput, UsersRound, ClipboardList, Flame, AlertTriangle,
  CalendarX, CalendarDays, TrendingUp, Lightbulb, Target, Clock,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import AppLayout from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { Building2 } from 'lucide-react';
import { usePipeline } from '@/context/PipelineContext';
import { calcScore, isSaleOverdue } from '@/types/pipeline';

// ── helpers ────────────────────────────────────────────────────────────────────

const FINISHED_KW = ['finaliz', 'cancelad', 'concluíd', 'encerrad', 'perdid', 'ganho'];
const isFinished = (name: string) => FINISHED_KW.some(kw => name.toLowerCase().includes(kw));
const STALE_DAYS = 7;

function greeting(name: string) {
  const h = new Date().getHours();
  const period = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return `${period}, ${name.split(' ')[0]}!`;
}

function fmtBRL(v: number) {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}K`;
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

function monthLabel(iso: string) {
  const [y, m] = iso.split('-');
  return new Date(Number(y), Number(m) - 1).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
}

const TEMP_COLORS: Record<string, string> = {
  quente: '#ef4444',
  morno:  '#f59e0b',
  frio:   '#60a5fa',
};
const TECH_COLORS: Record<string, string> = { RPA: '#3b82f6', IA: '#a855f7' };

// ── custom tooltip ─────────────────────────────────────────────────────────────

function ChartTooltip({ active, payload, label, currency }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      {label && <p className="font-medium text-foreground mb-1">{label}</p>}
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.fill || p.color }} className="font-semibold">
          {currency ? fmtBRL(p.value) : p.value}
          {p.name && p.name !== 'value' && p.name !== 'count' ? ` ${p.name}` : ''}
        </p>
      ))}
    </div>
  );
}

function PieLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) {
  if (percent < 0.06) return null;
  const RADIAN = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) * 0.55;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central"
      className="text-[10px] font-bold" style={{ fontSize: 10, fontWeight: 700 }}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────

export default function AdminHome() {
  const navigate = useNavigate();
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { cards, columns, loading } = usePipeline();

  // Active columns (exclude finished/cancelled), sorted by position
  const activeColumns = useMemo(
    () => columns.filter(c => !c.hidden && !isFinished(c.name)).sort((a, b) => a.position - b.position),
    [columns]
  );
  const finishedColIds = useMemo(
    () => new Set(columns.filter(c => isFinished(c.name)).map(c => c.id)),
    [columns]
  );
  const activeCards = useMemo(() => cards.filter(c => !finishedColIds.has(c.columnId)), [cards, finishedColIds]);

  // ── metrics ────────────────────────────────────────────────────────────────
  const metrics = useMemo(() => {
    const total        = activeCards.length;
    const hot          = activeCards.filter(c => c.temperature === 'quente').length;
    const overdueMeet  = activeCards.filter(c => {
      if (!c.lastContactAt) return false;
      return new Date(c.lastContactAt.slice(0, 10) + 'T00:00:00') < new Date(new Date().toDateString());
    }).length;
    const overdueSale  = activeCards.filter(isSaleOverdue).length;
    const avgScore     = total > 0 ? Math.round(activeCards.reduce((s, c) => s + calcScore(c), 0) / total) : 0;
    const totalValue   = activeCards.reduce((s, c) => s + (c.estimatedValue || 0), 0);
    return { total, hot, overdueMeet, overdueSale, avgScore, totalValue };
  }, [activeCards]);

  // ── chart: funnel per column ───────────────────────────────────────────────
  const funnelData = useMemo(() => activeColumns.map(col => {
    const colCards = activeCards.filter(c => c.columnId === col.id);
    return {
      name: col.name,
      count: colCards.length,
      value: colCards.reduce((s, c) => s + (c.estimatedValue || 0), 0),
      color: col.color,
    };
  }), [activeColumns, activeCards]);

  const funnelYAxisWidth = useMemo(
    () => Math.min(Math.max(funnelData.reduce((m, d) => Math.max(m, d.name.length), 0) * 7, 80), 200),
    [funnelData]
  );

  // ── chart: temperature donut ───────────────────────────────────────────────
  const tempData = useMemo(() => {
    const map: Record<string, number> = { quente: 0, morno: 0, frio: 0 };
    activeCards.forEach(c => { if (map[c.temperature] !== undefined) map[c.temperature]++; });
    return [
      { name: 'Quente', value: map.quente, color: TEMP_COLORS.quente },
      { name: 'Morno',  value: map.morno,  color: TEMP_COLORS.morno  },
      { name: 'Frio',   value: map.frio,   color: TEMP_COLORS.frio   },
    ].filter(d => d.value > 0);
  }, [activeCards]);

  // ── chart: technology donut ────────────────────────────────────────────────
  const techData = useMemo(() => {
    const map: Record<string, number> = { RPA: 0, IA: 0 };
    activeCards.forEach(c => { if (map[c.technology] !== undefined) map[c.technology]++; });
    return Object.entries(map).filter(([, v]) => v > 0).map(([k, v]) => ({ name: k, value: v, color: TECH_COLORS[k] }));
  }, [activeCards]);

  // ── chart: sales forecast by month ────────────────────────────────────────
  const forecastData = useMemo(() => {
    const map: Record<string, { count: number; value: number }> = {};
    activeCards.forEach(c => {
      if (!c.probableSaleDate) return;
      const key = c.probableSaleDate.slice(0, 7);
      if (!map[key]) map[key] = { count: 0, value: 0 };
      map[key].count++;
      map[key].value += c.estimatedValue || 0;
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, 8)
      .map(([k, v]) => ({ month: monthLabel(k), ...v }));
  }, [activeCards]);

  // ── strategic insights ─────────────────────────────────────────────────────
  const insights = useMemo(() => {
    const list: { icon: React.ElementType; color: string; bg: string; text: string }[] = [];

    // Hot leads value
    const hotCards = activeCards.filter(c => c.temperature === 'quente');
    const hotValue = hotCards.reduce((s, c) => s + (c.estimatedValue || 0), 0);
    if (hotCards.length > 0) {
      list.push({
        icon: Flame,
        color: 'text-rose-500', bg: 'bg-rose-50',
        text: hotValue > 0
          ? `${hotCards.length} lead${hotCards.length > 1 ? 's quentes' : ' quente'} com ${fmtBRL(hotValue)} em valor estimado.`
          : `${hotCards.length} lead${hotCards.length > 1 ? 's quentes' : ' quente'} no pipeline — dê atenção a eles.`,
      });
    }

    // Best scoring card
    const best = [...activeCards].sort((a, b) => calcScore(b) - calcScore(a))[0];
    if (best && calcScore(best) >= 60) {
      list.push({
        icon: Target,
        color: 'text-emerald-500', bg: 'bg-emerald-50',
        text: `Maior score: ${best.clientName} com ${calcScore(best)}% — alta probabilidade de conversão.`,
      });
    }

    // Upcoming forecast (next 2 months)
    const now = new Date();
    const next2 = forecastData.slice(0, 2);
    if (next2.length > 0) {
      const totalForecast = next2.reduce((s, d) => s + d.value, 0);
      const totalCount = next2.reduce((s, d) => s + d.count, 0);
      list.push({
        icon: TrendingUp,
        color: 'text-primary', bg: 'bg-primary/10',
        text: totalForecast > 0
          ? `Previsão nos próximos meses: ${totalCount} negócio${totalCount > 1 ? 's' : ''} totalizando ${fmtBRL(totalForecast)}.`
          : `${totalCount} negócio${totalCount > 1 ? 's' : ''} com fechamento previsto nos próximos meses.`,
      });
    }

    // Stale cards warning
    const staleCount = activeCards.filter(c => {
      const diff = Date.now() - new Date(c.updatedAt).getTime();
      return diff > STALE_DAYS * 24 * 60 * 60 * 1000;
    }).length;
    if (staleCount > 0) {
      list.push({
        icon: Clock,
        color: 'text-amber-500', bg: 'bg-amber-50',
        text: `${staleCount} card${staleCount > 1 ? 's' : ''} sem atualização há mais de ${STALE_DAYS} dias. Vale uma revisão.`,
      });
    }

    // Score health
    if (metrics.avgScore > 0) {
      const health = metrics.avgScore >= 65 ? 'saudável' : metrics.avgScore >= 40 ? 'moderado' : 'precisa atenção';
      list.push({
        icon: Lightbulb,
        color: 'text-blue-500', bg: 'bg-blue-50',
        text: `Score médio do pipeline: ${metrics.avgScore}% — nível ${health}.`,
      });
    }

    return list.slice(0, 4);
  }, [activeCards, forecastData, metrics]);

  // ── nav cards ──────────────────────────────────────────────────────────────
  const allNavCards = [
    { label: 'Calculadora de Viabilidade', desc: 'Dimensione automações RPA e IA.',        icon: LayoutDashboard, to: '/calculadora',    screen: 'calculadora' },
    { label: 'Pipeline',                   desc: 'Acompanhe o funil de vendas.',            icon: Kanban,          to: '/pipeline',       screen: 'pipeline' },
    { label: 'Reuniões Agendadas',         desc: 'Visualize as reuniões no calendário.',    icon: CalendarDays,    to: '/reunioes',       screen: 'reunioes' },
    { label: 'Painel Executivo',           desc: 'Análise consolidada por cliente.',        icon: Building2,       to: '/client-analysis', screen: 'painel_executivo' },
    { label: 'Business Case',             desc: 'Análises financeiras detalhadas.',        icon: Briefcase,       to: '/business-case',  screen: 'business_case' },
    { label: 'Propostas',                 desc: 'Gere documentos Word e PowerPoint.',      icon: FileOutput,      to: '/propostas',      screen: 'propostas' },
    { label: 'Clientes',                  desc: 'Cadastro e contatos dos clientes.',       icon: UsersRound,      to: '/configuracoes',  screen: null },
    ...(isAdmin ? [
      { label: 'Configurações', desc: 'Usuários, papéis e cadastros.',   icon: Settings,      to: '/configuracoes', screen: null },
    ] : []),
  ];

  const navCards = allNavCards.filter(c => isAdmin || !c.screen || can(c.screen));

  const metricCards = [
    { label: 'No Pipeline',       value: metrics.total,          icon: Kanban,        color: 'text-primary',    bg: 'bg-primary/10',  indicatorFilter: null },
    { label: 'Leads Quentes',     value: metrics.hot,            icon: Flame,         color: 'text-rose-500',   bg: 'bg-rose-50',     indicatorFilter: 'quentes' },
    { label: 'Reuniões Vencidas', value: metrics.overdueMeet,    icon: CalendarX,     color: 'text-amber-500',  bg: 'bg-amber-50',    indicatorFilter: null },
    { label: 'Vendas Expiradas',  value: metrics.overdueSale,    icon: AlertTriangle, color: 'text-orange-500', bg: 'bg-orange-50',   indicatorFilter: null },
    { label: 'Score Médio',       value: `${metrics.avgScore}%`, icon: TrendingUp,    color: 'text-emerald-500', bg: 'bg-emerald-50', indicatorFilter: null },
  ];

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">

        {/* Saudação */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground font-display">
            {loading ? 'Carregando…' : greeting(user?.name ?? 'usuário')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>

        {/* Métricas rápidas */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {metricCards.map(m => {
            const Icon = m.icon;
            return (
              <button key={m.label} onClick={() => navigate('/pipeline', m.indicatorFilter ? { state: { indicatorFilter: m.indicatorFilter } } : {})}
                className="glass-card p-4 text-left hover:border-primary/40 hover:bg-primary/5 transition-all group">
                <span className={`inline-flex p-2 rounded-lg ${m.bg} mb-3`}>
                  <Icon className={`w-4 h-4 ${m.color}`} />
                </span>
                <p className="text-2xl font-bold text-foreground leading-none">
                  {loading ? '—' : m.value}
                </p>
                <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{m.label}</p>
              </button>
            );
          })}
        </div>

        {/* Gráficos — linha 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Funil por etapa */}
          <div className="glass-card p-5 lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-4">Funil do Pipeline</p>
            {loading || funnelData.length === 0 ? (
              <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
                {loading ? 'Carregando…' : 'Nenhum dado disponível'}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={Math.max(funnelData.length * 36, 160)}>
                <BarChart data={funnelData} layout="vertical" margin={{ left: 0, right: 24, top: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={funnelYAxisWidth} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'hsl(var(--muted)/0.3)' }} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} label={{ position: 'right', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}>
                    {funnelData.map((d, i) => (
                      <Cell key={i} fill={d.color || 'hsl(var(--primary))'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Temperatura + Tecnologia */}
          <div className="flex flex-col gap-4">
            {/* Temperatura */}
            <div className="glass-card p-5 flex-1">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">Temperatura</p>
              {loading || tempData.length === 0 ? (
                <div className="flex items-center justify-center h-24 text-sm text-muted-foreground">—</div>
              ) : (
                <div className="flex items-center gap-3">
                  <ResponsiveContainer width={90} height={90}>
                    <PieChart>
                      <Pie data={tempData} cx="50%" cy="50%" innerRadius={22} outerRadius={42}
                        dataKey="value" labelLine={false} label={PieLabel}>
                        {tempData.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-1.5">
                    {tempData.map(d => (
                      <div key={d.name} className="flex items-center gap-1.5 text-xs">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                        <span className="text-muted-foreground">{d.name}</span>
                        <span className="font-semibold text-foreground ml-auto">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Tecnologia */}
            <div className="glass-card p-5 flex-1">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">Tecnologia</p>
              {loading || techData.length === 0 ? (
                <div className="flex items-center justify-center h-24 text-sm text-muted-foreground">—</div>
              ) : (
                <div className="flex items-center gap-3">
                  <ResponsiveContainer width={90} height={90}>
                    <PieChart>
                      <Pie data={techData} cx="50%" cy="50%" innerRadius={22} outerRadius={42}
                        dataKey="value" labelLine={false} label={PieLabel}>
                        {techData.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-1.5">
                    {techData.map(d => (
                      <div key={d.name} className="flex items-center gap-1.5 text-xs">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                        <span className="text-muted-foreground">{d.name}</span>
                        <span className="font-semibold text-foreground ml-auto">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Gráfico — Previsão de Fechamento */}
        {!loading && forecastData.length > 0 && (
          <div className="glass-card p-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-4">Previsão de Fechamento por Mês</p>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={forecastData} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'hsl(var(--muted)/0.3)' }} />
                <Bar dataKey="count" name="leads" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]}
                  label={{ position: 'top', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Insights estratégicos */}
        {!loading && insights.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Insights</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {insights.map((ins, i) => {
                const Icon = ins.icon;
                return (
                  <div key={i} className="glass-card p-4 flex items-start gap-3">
                    <span className={`shrink-0 p-2 rounded-lg ${ins.bg}`}>
                      <Icon className={`w-4 h-4 ${ins.color}`} />
                    </span>
                    <p className="text-sm text-foreground leading-relaxed">{ins.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Navegação rápida */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Navegar para</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {navCards.map(card => {
              const Icon = card.icon;
              return (
                <button key={card.to} onClick={() => navigate(card.to)}
                  className="glass-card p-4 text-left space-y-2.5 hover:border-primary/50 hover:bg-primary/5 transition-all group">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <Icon className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">{card.label}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">{card.desc}</p>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                    Acessar <ArrowRight className="w-3 h-3" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

      </div>
    </AppLayout>
  );
}
