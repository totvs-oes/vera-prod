import { useState } from 'react';
import {
  Kanban, Flame, TrendingUp, Target, Clock,
  DollarSign, CheckCircle2, Percent, CalendarCheck, Users,
} from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { PageTitle } from '@/components/PageTitle';
import { useAuth } from '@/context/AuthContext';
import { usePipeline } from '@/context/PipelineContext';
import { useDashboardIndicators, EMPTY_DASHBOARD_FILTERS, DashboardFilters } from '@/hooks/useDashboardIndicators';
import { DashboardFiltersBar } from '@/components/dashboard/DashboardFiltersBar';
import {
  KpiCard, SplitKpiCard, ComparativeKpiCard, ConversionKpiCard,
  formatBRL, formatInt, formatPct, formatMonths, formatFte,
} from '@/components/dashboard/KpiCard';
import { AgingFunnelChart } from '@/components/dashboard/AgingFunnelChart';
import { ReportsSection } from '@/components/reports/ReportsSection';

// ── helpers ────────────────────────────────────────────────────────────────────

function greeting(name: string) {
  const h = new Date().getHours();
  const period = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return `${period}, ${name.split(' ')[0]}!`;
}

// ── page ───────────────────────────────────────────────────────────────────────

export default function AdminHome() {
  const { user } = useAuth();
  const { loading } = usePipeline();

  const [filters, setFilters] = useState<DashboardFilters>(EMPTY_DASHBOARD_FILTERS);
  const indicators = useDashboardIndicators(filters);

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">

        <PageTitle
          title={loading ? 'Carregando…' : greeting(user?.name ?? 'usuário')}
          description={new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        />

        {/* Filtros globais */}
        <DashboardFiltersBar filters={filters} onChange={setFilters} options={indicators.filterOptions} />

        {/* Indicadores */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            icon={Kanban} color="text-primary" bg="bg-primary/10"
            title="Pipeline de Oportunidades" value={formatInt(indicators.pipelineTotal)}
            loading={indicators.loading}
            description="Quantos clientes estão, agora, em alguma etapa ativa do funil de vendas — da entrada até a proposta, antes de fechar ou cancelar. Conta os cards do quadro de Pipeline, excluindo os que estão nos blocos “CANCELADO” e “FINALIZADO”."
          />
          <KpiCard
            icon={Flame} color="text-rose-600" bg="bg-rose-50"
            title="Leads Quentes" value={formatInt(indicators.leadsQuentes)}
            loading={indicators.loading}
            description="Entre os clientes ativos, quantos foram marcados pela equipe como “temperatura quente” — sinal de que a venda tem boa chance de fechar em breve. Contagem dos cards com a bandeira “quente” ligada no Pipeline. É uma classificação manual — alguém do time precisa marcar o card como quente. Não é calculada sozinha."
          />

          {indicators.canViewFinancial && (
            <>
              <KpiCard
                icon={DollarSign} color="text-emerald-600" bg="bg-emerald-50"
                title="Receita Recorrente Potencial (MRR)" value={formatBRL(indicators.mrrPotencial)}
                loading={indicators.loading}
                description="Quanto a empresa poderia faturar por mês, todo mês, se todos os negócios ainda em aberto fechassem — o “MRR” de tudo que ainda está sendo negociado. Soma o valor recorrente com margem na Calculadora de Viabilidade de cada cliente que ainda está no bloco “PROPOSTA”."
              />
              <KpiCard
                icon={CheckCircle2} color="text-emerald-600" bg="bg-emerald-50"
                title="Receita Recorrente Realizada (MRR)" value={formatBRL(indicators.mrrRealizado)}
                loading={indicators.loading}
                description="A mesma conta do indicador acima, mas olhando só para os clientes que já fecharam negócio — o MRR que já foi de fato conquistado, não apenas projetado. Soma o valor recorrente com margem de cada cliente que está no bloco “FINALIZADO”."
              />
              <KpiCard
                icon={TrendingUp} color="text-blue-600" bg="bg-blue-50"
                title="Recorrente Médio por Cliente" value={formatBRL(indicators.recorrenteMedio)}
                loading={indicators.loading}
                description="O ticket recorrente médio dos negócios em aberto — ajuda a entender se o pipeline atual é formado por negócios grandes ou pequenos. Divide o valor de MRR Potencial pela quantidade de estimativas com valor recorrente informado, considerando apenas os clientes no bloco “PROPOSTA”."
              />
              <div className="sm:col-span-2">
                <SplitKpiCard
                  icon={Percent} color="text-violet-600" bg="bg-violet-50"
                  title="Retorno Financeiro Estimado"
                  left={{ label: 'ROI médio', value: formatPct(indicators.roiMedio) }}
                  right={{ label: 'Retorno anual médio', value: formatBRL(indicators.retornoAnualMedio) }}
                  loading={indicators.loading}
                  description="Um único card com dois números lado a lado: ROI médio (quanto o cliente ganha em relação ao que investe) e retorno anual médio (o benefício em R$ que a automação traria por ano). Calculado a partir dos mesmos números da Calculadora de Viabilidade — tempo economizado, redução de erros etc., convertidos em R$."
                />
              </div>
              <KpiCard
                icon={Clock} color="text-amber-600" bg="bg-amber-50"
                title="Payback Médio" value={formatMonths(indicators.paybackMedio)}
                loading={indicators.loading}
                description="O tempo médio, em meses, que o cliente levaria para recuperar o valor investido na automação. Calculado a partir do campo “Payback” da Calculadora de Viabilidade."
              />
            </>
          )}

          <KpiCard
            icon={CalendarCheck} color="text-primary" bg="bg-primary/10"
            title="Fechamentos Previstos (Mês Atual)" value={formatInt(indicators.fechamentosPrevistos)}
            loading={indicators.loading}
            description="Quantos clientes ativos têm uma data provável de fechamento marcada dentro do mês corrente. O número reinicia todo mês — considera só o mês vigente, nunca meses passados ou futuros. Considera somente os clientes no bloco “PROPOSTA”."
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
                description="Quantas “pessoas em tempo integral” a automação libera da operação do cliente — compara o time necessário hoje com o necessário depois de automatizar. Potencialmente liberado considera os negócios ainda em aberto (bloco “PROPOSTA”); efetivamente liberado considera os já fechados (bloco “FINALIZADO”). Cada bloco mostra soma total e média por cliente."
              />
            </div>
          )}

          <ConversionKpiCard
            icon={Target} color="text-emerald-600" bg="bg-emerald-50"
            title="Taxa de Conversão" percent={indicators.taxaConversao}
            loading={indicators.loading}
            description="O percentual de clientes que chegaram até o fim do funil (bloco “FINALIZADO”) em relação ao total de clientes ativos e finalizados (blocos “DOCUMENTAÇÃO”, “PROPOSTA”, “CANCELADO” e “FINALIZADO”). É o termômetro geral de eficiência do funil de vendas."
          />
        </div>

        {/* Aging por etapa do funil */}
        <AgingFunnelChart data={indicators.aging} loading={indicators.loading} />

        {/* Relatórios — dados financeiros de todos os clientes, mesma regra de acesso das
            demais informações financeiras da Home */}
        {indicators.canViewFinancial && <ReportsSection />}

      </div>
    </AppLayout>
  );
}
