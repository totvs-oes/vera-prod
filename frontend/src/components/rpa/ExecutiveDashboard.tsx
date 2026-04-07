import { motion } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldAlert,
  Clock,
  DollarSign,
  TrendingUp,
  Gauge,
  Users,
  Bot,
  CalendarClock,
  BarChart3,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { RPAInputs, RPAResults, FREQUENCIA_OPTIONS } from "@/lib/rpa-calculator";

interface Props {
  inputs: RPAInputs;
  results: RPAResults;
}

function KPICard({
  icon,
  label,
  value,
  subtitle,
  variant = "default",
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subtitle?: string;
  variant?: "default" | "success" | "warning" | "danger";
}) {
  const colorMap = {
    default: "text-foreground",
    success: "text-primary glow-text",
    warning: "text-[hsl(var(--warning))]",
    danger: "text-destructive",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-4 flex flex-col gap-1"
    >
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-xs font-display uppercase tracking-widest">{label}</span>
      </div>
      <p className={`text-2xl font-display font-bold ${colorMap[variant]}`}>
        {typeof value === "number"
          ? value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })
          : value}
      </p>
      {subtitle && <span className="text-xs text-muted-foreground">{subtitle}</span>}
    </motion.div>
  );
}

function StatusIndicator({ label, status, detail }: { label: string; status: "ok" | "warning" | "danger"; detail: string }) {
  const icons = {
    ok: <CheckCircle2 className="w-4 h-4 text-primary" />,
    warning: <AlertTriangle className="w-4 h-4 text-[hsl(var(--warning))]" />,
    danger: <XCircle className="w-4 h-4 text-destructive" />,
  };

  return (
    <div className="flex items-start gap-3 py-2 border-b border-border/50 last:border-0">
      {icons[status]}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-display font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

const ExecutiveDashboard = ({ inputs, results }: Props) => {
  const viabilidadeStatus =
    results.viabilidade === "Viável" ? "ok" : results.viabilidade === "Aguardar Alterações" ? "warning" : "danger";

  const captchaStatus = inputs.captcha === "sim" ? "warning" : "ok";

  const esforcoVariant =
    results.esforco === "Baixo Esforço" ? "success" : results.esforco === "Médio Esforço" ? "warning" : "danger";

  const paybackVariant =
    typeof results.propostaHoras === "string" ? "danger" : results.paybackEstimado <= 12 ? "success" : results.paybackEstimado <= 24 ? "warning" : "danger";

  const freqLabel = FREQUENCIA_OPTIONS.find((f) => f.value === inputs.frequencia)?.label ?? inputs.frequencia;

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-display font-bold text-foreground flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary" />
              Painel Executivo
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {inputs.nomeAutomacao || "Automação sem nome"} — {inputs.cliente || "Cliente não informado"}
            </p>
          </div>
          <Badge
            variant={results.viabilidade === "Viável" ? "default" : "destructive"}
            className="text-sm px-4 py-1.5 font-display self-start"
          >
            {results.viabilidade}
          </Badge>
        </div>
      </motion.div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          icon={<Gauge className="w-4 h-4" />}
          label="% Automação"
          value={`${(results.percentualAutomacao * 100).toFixed(1)}%`}
          variant="success"
        />
        <KPICard
          icon={<TrendingUp className="w-4 h-4" />}
          label="% Esforço"
          value={`${(results.percentualEsforco * 100).toFixed(1)}%`}
          variant={esforcoVariant as "success" | "warning" | "danger"}
          subtitle={results.esforco}
        />
        <KPICard
          icon={<Clock className="w-4 h-4" />}
          label="Proposta de Horas"
          value={
            typeof results.propostaHoras === "number"
              ? `${results.propostaHoras.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}h`
              : results.propostaHoras
          }
          variant={typeof results.propostaHoras === "string" ? "danger" : "default"}
        />
        <KPICard
          icon={<CalendarClock className="w-4 h-4" />}
          label="Payback Estimado"
          value={
            typeof results.propostaHoras === "string"
              ? "N/A"
              : `${results.paybackEstimado.toFixed(1)} meses`
          }
          variant={paybackVariant as "success" | "warning" | "danger"}
        />
      </div>

      {/* Financial Row */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <KPICard
          icon={<DollarSign className="w-4 h-4" />}
          label="Retorno Mensal"
          value={`R$ ${results.beneficiosMensais.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
          variant="success"
        />
        <KPICard
          icon={<DollarSign className="w-4 h-4" />}
          label="Retorno Anual"
          value={`R$ ${results.beneficiosAnuais.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
          variant="success"
        />
        <KPICard
          icon={<DollarSign className="w-4 h-4" />}
          label="Custo Retrabalho"
          value={`R$ ${results.custoRetrabalho.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
          subtitle="Recuperado com automação"
          variant="warning"
        />
      </div>

      {/* Status Checks */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="glass-card p-6"
      >
        <h3 className="font-display text-sm font-semibold tracking-wide uppercase text-foreground/80 mb-4 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-primary" />
          Checklist de Viabilidade
        </h3>
        <StatusIndicator
          label="Viabilidade Geral"
          status={viabilidadeStatus}
          detail={`Classificação: ${results.viabilidade} (Score: ${results.resultadoViabilidade.toFixed(2)})`}
        />
        <StatusIndicator
          label="CAPTCHA"
          status={captchaStatus}
          detail={
            inputs.captcha === "sim"
              ? "Necessário Anti-Captcha — comunicar cliente"
              : "Sem restrições de CAPTCHA"
          }
        />
        <StatusIndicator
          label="Estabilidade do Processo"
          status={
            results.resultado3 === "Aguardar Alterações" ? "danger" : typeof results.resultado3 === "number" && results.resultado3 > 0.4 ? "warning" : "ok"
          }
          detail={`Score: ${results.resultado3}`}
        />
        <StatusIndicator
          label="Estabilidade dos Sistemas"
          status={
            results.resultado4 === "Aguardar Alterações" ? "danger" : typeof results.resultado4 === "number" && results.resultado4 > 0.4 ? "warning" : "ok"
          }
          detail={`Score: ${results.resultado4}`}
        />
        <StatusIndicator
          label="Citrix / VDI"
          status={inputs.citrixVDI === "sim" ? "warning" : "ok"}
          detail={inputs.citrixVDI === "sim" ? "Multiplicador 1.6x aplicado" : "Sem impacto"}
        />
        <StatusIndicator
          label="OCR / Dados Escaneados"
          status={inputs.dadosEscaneados === "sim" ? "warning" : "ok"}
          detail={inputs.dadosEscaneados === "sim" ? "Multiplicador 1.6x aplicado" : "Sem impacto"}
        />
      </motion.div>

      {/* Hours Breakdown */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="glass-card p-6"
      >
        <h3 className="font-display text-sm font-semibold tracking-wide uppercase text-foreground/80 mb-4 flex items-center gap-2">
          <Clock className="w-4 h-4 text-primary" />
          Composição de Horas
        </h3>
        <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2">
          {[
            { label: "Base de Dev (BB)", value: `${results.horasDevBase}h` },
            { label: "Documentação (BC)", value: `${inputs.documentacao}h` },
            { label: "Homologação (BD)", value: `${inputs.homologacao}h` },
            { label: "Op. Assistida (BE)", value: `${inputs.operacaoAssistida}h` },
            { label: "Acréscimo (BF)", value: `${inputs.acrescimoHoras}h` },
            { label: "Margem (BL)", value: `${results.horasMargem.toFixed(1)}h` },
            {
              label: "Sustentação (BJ)",
              value:
                typeof results.horasSustentacao === "number"
                  ? `${results.horasSustentacao}h`
                  : "N/A",
            },
            {
              label: "Sustentação Diária (BK)",
              value: `${results.sustentacaoDiariaMin.toFixed(1)} min`,
            },
          ].map((row) => (
            <div key={row.label} className="flex justify-between py-1.5 border-b border-border/50">
              <span className="text-xs text-muted-foreground">{row.label}</span>
              <span className="text-sm font-display font-semibold text-foreground">{row.value}</span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Operational Summary */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="glass-card p-6"
      >
        <h3 className="font-display text-sm font-semibold tracking-wide uppercase text-foreground/80 mb-4 flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" />
          Resumo Operacional
        </h3>
        <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2">
          {[
            { label: "Frequência", value: freqLabel },
            { label: "Volume de Transações", value: inputs.volumeTransacoes.toLocaleString("pt-BR") },
            { label: "Tempo Médio/Transação", value: `${inputs.tempoMedioTransacao} min` },
            { label: "Colaboradores", value: inputs.qtdColaboradores },
            { label: "Horas Investidas (Z)", value: `${results.horasInvestidas.toFixed(1)}h` },
            { label: "FTE Investido (AC)", value: results.fteInvestido.toFixed(3) },
            {
              label: "Custo Médio/Envolvido (AA)",
              value: `R$ ${results.custoMedioEnvolvidos.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
            },
            {
              label: "Custo por Transação (AD)",
              value: `R$ ${results.custoTransacao.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
            },
          ].map((row) => (
            <div key={row.label} className="flex justify-between py-1.5 border-b border-border/50">
              <span className="text-xs text-muted-foreground">{row.label}</span>
              <span className="text-sm font-display font-semibold text-foreground">
                {typeof row.value === "number" ? row.value.toLocaleString("pt-BR") : row.value}
              </span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Comments if any */}
      {inputs.comentarios && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="glass-card p-6"
        >
          <h3 className="font-display text-sm font-semibold tracking-wide uppercase text-foreground/80 mb-2 flex items-center gap-2">
            <Bot className="w-4 h-4 text-primary" />
            Comentários
          </h3>
          <p className="text-sm text-muted-foreground whitespace-pre-wrap">{inputs.comentarios}</p>
        </motion.div>
      )}
    </div>
  );
};

export default ExecutiveDashboard;
