import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Settings, ArrowRight, Kanban, Briefcase,
  FileOutput, UsersRound, Flame, Building2,
  CalendarDays, TrendingUp, Lightbulb, Target, Clock,
  DollarSign, CheckCircle2, Percent, CalendarCheck, Users,
} from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { usePipeline } from '@/context/PipelineContext';
import { calcScore } from '@/types/pipeline';
import { useDashboardIndicators, EMPTY_DASHBOARD_FILTERS, DashboardFilters } from '@/hooks/useDashboardIndicators';
import { DashboardFiltersBar } from '@/components/dashboard/DashboardFiltersBar';
import {
  KpiCard, SplitKpiCard, ComparativeKpiCard, ConversionKpiCard,
  formatBRL, formatInt, formatPct, formatMonths, formatFte,
} from '@/components/dashboard/KpiCard';
import { AgingFunnelChart } from '@/components/dashboard/AgingFunnelChart';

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

// ── page ───────────────────────────────────────────────────────────────────────

export default function AdminHome() {
  const navigate = useNavigate();
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { cards, columns, loading } = usePipeline();

  const [filters, setFilters] = useState<DashboardFilters>(EMPTY_DASHBOARD_FILTERS);
  const indicators = useDashboardIndicators(filters);

  // Active columns/cards (exclude finished/cancelled) — usados só pelo painel de Insights abaixo
  const finishedColIds = useMemo(
    () => new Set(columns.filter(c => isFinished(c.name)).map(c => c.id)),
    [columns]
  );
  const activeCards = useMemo(() => cards.filter(c => !finishedColIds.has(c.columnId)), [cards, finishedColIds]);

  const metrics = useMemo(() => {
    const total = activeCards.length;
    const avgScore = total > 0 ? Math.round(activeCards.reduce((s, c) => s + calcScore(c), 0) / total) : 0;
    return { avgScore };
  }, [activeCards]);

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
      .map(([k, v]) => v);
  }, [activeCards]);

  // ── insights estratégicos ─────────────────────────────────────────────────
  const insights = useMemo(() => {
    const list: { icon: React.ElementType; color: string; bg: string; text: string }[] = [];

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

    const best = [...activeCards].sort((a, b) => calcScore(b) - calcScore(a))[0];
    if (best && calcScore(best) >= 60) {
      list.push({
        icon: Target,
        color: 'text-emerald-500', bg: 'bg-emerald-50',
        text: `Maior score: ${best.clientName} com ${calcScore(best)}% — alta probabilidade de conversão.`,
      });
    }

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

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">

        {/* Saudação */}
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground font-display">
            {loading ? 'Carregando…' : greeting(user?.name ?? 'usuário')}
          </h1>
          <p className="text-sm mt-0.5">
            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>

        {/* Filtros globais */}
        <DashboardFiltersBar filters={filters} onChange={setFilters} options={indicators.filterOptions} />

        {/* Indicadores */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            icon={Kanban} color="text-primary" bg="bg-primary/10"
            title="Pipeline de Oportunidades" value={formatInt(indicators.pipelineTotal)}
            loading={indicators.loading}
          />
          <KpiCard
            icon={Flame} color="text-rose-600" bg="bg-rose-50"
            title="Leads Quentes" value={formatInt(indicators.leadsQuentes)}
            loading={indicators.loading}
          />

          {indicators.canViewFinancial && (
            <>
              <KpiCard
                icon={DollarSign} color="text-emerald-600" bg="bg-emerald-50"
                title="Receita Recorrente Potencial (MRR)" value={formatBRL(indicators.mrrPotencial)}
                loading={indicators.loading}
              />
              <KpiCard
                icon={CheckCircle2} color="text-emerald-600" bg="bg-emerald-50"
                title="Receita Recorrente Realizada (MRR)" value={formatBRL(indicators.mrrRealizado)}
                loading={indicators.loading}
              />
              <KpiCard
                icon={TrendingUp} color="text-blue-600" bg="bg-blue-50"
                title="Recorrente Médio por Cliente" value={formatBRL(indicators.recorrenteMedio)}
                loading={indicators.loading}
              />
              <div className="sm:col-span-2">
                <SplitKpiCard
                  icon={Percent} color="text-violet-600" bg="bg-violet-50"
                  title="Retorno Financeiro Estimado"
                  left={{ label: 'ROI médio', value: formatPct(indicators.roiMedio) }}
                  right={{ label: 'Retorno anual médio', value: formatBRL(indicators.retornoAnualMedio) }}
                  loading={indicators.loading}
                />
              </div>
              <KpiCard
                icon={Clock} color="text-amber-600" bg="bg-amber-50"
                title="Payback Médio" value={formatMonths(indicators.paybackMedio)}
                loading={indicators.loading}
              />
            </>
          )}

          <KpiCard
            icon={CalendarCheck} color="text-primary" bg="bg-primary/10"
            title="Fechamentos Previstos (Mês Atual)" value={formatInt(indicators.fechamentosPrevistos)}
            loading={indicators.loading}
          />

          {indicators.canViewFinancial && (
            <div className="sm:col-span-2">
              <ComparativeKpiCard
                icon={Users} color="text-cyan-600" bg="bg-cyan-50"
                title="Redução de FTE (Full-Time Equivalent)"
                left={{
                  label: 'Potencialmente liberado',
                  sum: formatFte(indicators.fteLiberadoPotencial.sum),
                  avg: formatFte(indicators.fteLiberadoPotencial.avg),
                }}
                right={{
                  label: 'Efetivamente liberado',
                  sum: formatFte(indicators.fteLiberadoRealizado.sum),
                  avg: formatFte(indicators.fteLiberadoRealizado.avg),
                }}
                loading={indicators.loading}
              />
            </div>
          )}

          <ConversionKpiCard
            icon={Target} color="text-emerald-600" bg="bg-emerald-50"
            title="Taxa de Conversão" percent={indicators.taxaConversao}
            loading={indicators.loading}
          />
        </div>

        {/* Aging por etapa do funil */}
        <AgingFunnelChart data={indicators.aging} loading={indicators.loading} />

        {/* Insights estratégicos */}
        {!loading && insights.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-3">Insights</p>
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
          <p className="text-xs font-semibold uppercase tracking-widest mb-3">Navegar para</p>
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
                    <p className="text-[11px] mt-0.5 leading-relaxed">{card.desc}</p>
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
