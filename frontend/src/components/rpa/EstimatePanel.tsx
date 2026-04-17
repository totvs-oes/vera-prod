import { motion } from "framer-motion";
import {
  Gauge,
  Clock,
  FileCheck,
  Wrench,
  TrendingUp,
  DollarSign,
  FileText,
  MessageSquare,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import ParameterCard, { NumericInput } from "@/components/ParameterCard";
import { RPAInputs, RPAResults } from "@/lib/rpa-calculator";

interface Props {
  inputs: RPAInputs;
  update: <K extends keyof RPAInputs>(key: K, value: RPAInputs[K]) => void;
  results: RPAResults;
}

function ResultRow({
  label,
  value,
  suffix,
  highlight,
}: {
  label: string;
  value: number | string;
  suffix?: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span
        className={`font-display font-semibold text-sm ${
          highlight ? "text-primary glow-text text-lg" : "text-foreground"
        }`}
      >
        {typeof value === "number"
          ? value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })
          : value}
        {suffix}
      </span>
    </div>
  );
}

const EstimatePanel = ({ inputs, update, results }: Props) => (
  <div className="space-y-4">
    {/* Automation & Effort summary */}
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-6"
    >
      <div className="grid grid-cols-5 gap-4 text-center mb-4">
        <div>
          <p className="text-xs text-muted-foreground font-display uppercase tracking-widest mb-1">
            % Automação
          </p>
          <motion.p
            key={results.percentualAutomacao}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            className="text-3xl font-display font-bold text-primary glow-text"
          >
            {(results.percentualAutomacao * 100).toFixed(1)}%
          </motion.p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-display uppercase tracking-widest mb-1">
            % Esforço
          </p>
          <motion.p
            key={results.percentualEsforco}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            className="text-3xl font-display font-bold text-accent"
          >
            {(results.percentualEsforco * 100).toFixed(1)}%
          </motion.p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-display uppercase tracking-widest mb-1">
            Proposta Horas
          </p>
          <motion.p
            key={String(results.propostaHoras)}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            className="text-3xl font-display font-bold text-primary glow-text"
          >
            {typeof results.propostaHoras === "number"
              ? `${results.propostaHoras.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}h`
              : results.propostaHoras}
          </motion.p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-display uppercase tracking-widest mb-1">
            Sustentação
          </p>
          <motion.p
            key={String(results.horasSustentacao)}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            className="text-3xl font-display font-bold text-primary glow-text"
          >
            {typeof results.horasSustentacao === "number"
              ? `${results.horasSustentacao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}h`
              : results.horasSustentacao}
          </motion.p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-display uppercase tracking-widest mb-1">
            Esforço
          </p>
          <Badge
            variant={
              results.esforco === "Baixo Esforço"
                ? "default"
                : results.esforco === "Médio Esforço"
                ? "secondary"
                : "destructive"
            }
            className="text-sm px-3 py-1 font-display"
          >
            {results.esforco}
          </Badge>
        </div>
      </div>
    </motion.div>

    {/* Adjustable parameters */}
    <div className="grid sm:grid-cols-2 gap-4">
      <ParameterCard icon={<FileText className="w-4 h-4" />} title="Horas de Documentação">
        <NumericInput
          value={inputs.documentacao}
          onChange={(v) => update("documentacao", v)}
          className="bg-muted border-border"
          min={0}
        />
      </ParameterCard>

      <ParameterCard icon={<FileCheck className="w-4 h-4" />} title="Horas de Homologação">
        <NumericInput
          value={inputs.homologacao}
          onChange={(v) => update("homologacao", v)}
          className="bg-muted border-border"
          min={0}
        />
      </ParameterCard>

      <ParameterCard icon={<Wrench className="w-4 h-4" />} title="Horas de Operação Assistida">
        <NumericInput
          value={inputs.operacaoAssistida}
          onChange={(v) => update("operacaoAssistida", v)}
          className="bg-muted border-border"
          min={0}
        />
      </ParameterCard>

      <ParameterCard icon={<Clock className="w-4 h-4" />} title="Acréscimo em Horas">
        <NumericInput
          value={inputs.acrescimoHoras}
          onChange={(v) => update("acrescimoHoras", v)}
          className="bg-muted border-border"
        />
      </ParameterCard>

      <ParameterCard icon={<Gauge className="w-4 h-4" />} title="Margem (%)">
        <NumericInput
          value={inputs.margemPercentual}
          onChange={(v) => update("margemPercentual", v)}
          className="bg-muted border-border"
          min={0}
          step={0.1}
        />
      </ParameterCard>

      <ParameterCard icon={<FileCheck className="w-4 h-4" />} title="% Horas Convertidas p/ Sustentação">
        <NumericInput
          value={inputs.percentualSustentacao}
          onChange={(v) => update("percentualSustentacao", v)}
          className="bg-muted border-border"
          min={0}
          step={0.1}
        />
        <p className="text-xs text-muted-foreground mt-1">Recomendado: 4,5%</p>
      </ParameterCard>

      <ParameterCard icon={<DollarSign className="w-4 h-4" />} title="Valor Recorrente Da Automação (Mensal)">
        <NumericInput
          value={inputs.custoMedioRPA}
          onChange={(v) => update("custoMedioRPA", v)}
          className="bg-muted border-border"
        />
        <p className="text-xs text-muted-foreground mt-1">Usado como investimento anual na análise de clientes (× 12)</p>
      </ParameterCard>

      <ParameterCard icon={<DollarSign className="w-4 h-4" />} title="Custo de Implantação / Setup (R$)">
        <NumericInput
          value={inputs.custoImplantacao}
          onChange={(v) => update("custoImplantacao", v)}
          className="bg-muted border-border"
          min={0}
        />
      </ParameterCard>

      <ParameterCard icon={<MessageSquare className="w-4 h-4" />} title="Comentários Adicionais">
        <Textarea
          value={inputs.comentarios}
          onChange={(e) => update("comentarios", e.target.value)}
          placeholder="Observações..."
          className="bg-muted border-border min-h-[60px]"
        />
      </ParameterCard>
    </div>

    {/* Final results */}
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="glass-card p-6 space-y-1"
    >
      <h3 className="font-display text-sm font-semibold tracking-wide uppercase text-foreground/80 mb-3 flex items-center gap-2">
        <TrendingUp className="w-4 h-4 text-primary" />
        Proposta & Resultados
      </h3>
      <ResultRow label="Base de Horas de Dev (BB)" value={results.horasDevBase} suffix="h" />
      <ResultRow label="Documentação (BC)" value={inputs.documentacao} suffix="h" />
      <ResultRow label="Homologação (BD)" value={inputs.homologacao} suffix="h" />
      <ResultRow label="Operação Assistida (BE)" value={inputs.operacaoAssistida} suffix="h" />
      <ResultRow label="Acréscimo (BF)" value={inputs.acrescimoHoras} suffix="h" />
      <ResultRow label="Horas de Margem (BL)" value={results.horasMargem} suffix="h" />
      <ResultRow
        label="Proposta de Horas p/ Automação (BH)"
        value={typeof results.propostaHoras === "number" ? results.propostaHoras : results.propostaHoras}
        suffix={typeof results.propostaHoras === "number" ? "h" : ""}
        highlight
      />

      <div className="h-px bg-border my-2" />

      <ResultRow
        label="Horas de Sustentação (BJ)"
        value={typeof results.horasSustentacao === "number" ? results.horasSustentacao : results.horasSustentacao}
        suffix={typeof results.horasSustentacao === "number" ? "h" : ""}
        highlight
      />
      <ResultRow
        label="Sustentação Diária (BK)"
        value={results.sustentacaoDiariaMin}
        suffix=" min"
      />

      <div className="h-px bg-border my-2" />

      <ResultRow
        label="Estimativa de Retorno Mensal (BN)"
        value={`R$ ${results.beneficiosMensais.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
      />
      <ResultRow
        label="Estimativa de Retorno Anual (BO)"
        value={`R$ ${results.beneficiosAnuais.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
      />
      <ResultRow
        label="Payback Estimado (BS)"
        value={results.paybackEstimado}
        suffix=" meses"
        highlight
      />
    </motion.div>
  </div>
);

export default EstimatePanel;
