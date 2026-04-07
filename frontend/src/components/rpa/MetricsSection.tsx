import {
  Clock,
  Users,
  DollarSign,
  Calendar,
  Timer,
  Calculator,
  AlertTriangle,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ParameterCard from "@/components/ParameterCard";
import {
  RPAInputs,
  RPAResults,
  FREQUENCIA_OPTIONS,
} from "@/lib/rpa-calculator";

interface Props {
  inputs: RPAInputs;
  update: <K extends keyof RPAInputs>(key: K, value: RPAInputs[K]) => void;
  results: RPAResults;
}

function MetricDisplay({ label, value, suffix }: { label: string; value: number | string; suffix?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-display font-semibold text-sm text-primary">
        {typeof value === "number" ? value.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : value}
        {suffix}
      </span>
    </div>
  );
}

const MetricsSection = ({ inputs, update, results }: Props) => (
  <div className="space-y-4">
    <div className="grid sm:grid-cols-2 gap-4">
      <ParameterCard icon={<Clock className="w-4 h-4" />} title="Frequência do Processo">
        <Select value={inputs.frequencia} onValueChange={(v) => update("frequencia", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {FREQUENCIA_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label} ({o.fator} dias/ano)
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ParameterCard>

      <ParameterCard icon={<Calculator className="w-4 h-4" />} title="Volume de Transações">
        <Input
          type="number"
          value={inputs.volumeTransacoes}
          onChange={(e) => update("volumeTransacoes", Number(e.target.value))}
          className="bg-muted border-border"
          min={0}
        />
      </ParameterCard>

      <ParameterCard icon={<Timer className="w-4 h-4" />} title="Tempo Médio por Transação (min)">
        <Input
          type="number"
          value={inputs.tempoMedioTransacao}
          onChange={(e) => update("tempoMedioTransacao", Number(e.target.value))}
          className="bg-muted border-border"
          min={0}
        />
      </ParameterCard>

      <ParameterCard icon={<Users className="w-4 h-4" />} title="Quantidade de Colaboradores">
        <Input
          type="number"
          value={inputs.qtdColaboradores}
          onChange={(e) => update("qtdColaboradores", Number(e.target.value))}
          className="bg-muted border-border"
          min={1}
        />
      </ParameterCard>

      <ParameterCard icon={<DollarSign className="w-4 h-4" />} title="Custo Total Mensal da Área (R$)">
        <Input
          type="number"
          value={inputs.custoTotalMensal}
          onChange={(e) => update("custoTotalMensal", Number(e.target.value))}
          className="bg-muted border-border"
        />
      </ParameterCard>

      <ParameterCard icon={<Calendar className="w-4 h-4" />} title="Carga Horária Diária">
        <Input
          type="number"
          value={inputs.cargaHorariaDiaria}
          onChange={(e) => update("cargaHorariaDiaria", Number(e.target.value))}
          className="bg-muted border-border"
        />
      </ParameterCard>

      <ParameterCard icon={<Calendar className="w-4 h-4" />} title="Média de Dias Úteis no Mês">
        <Input
          type="number"
          value={inputs.mediaDiasMes}
          onChange={(e) => update("mediaDiasMes", Number(e.target.value))}
          className="bg-muted border-border"
        />
      </ParameterCard>

      <ParameterCard icon={<AlertTriangle className="w-4 h-4" />} title="Média de Erros Humanos (%)">
        <Input
          type="number"
          value={inputs.mediaErrosHumanos}
          onChange={(e) => update("mediaErrosHumanos", Number(e.target.value))}
          className="bg-muted border-border"
          min={0}
          max={100}
          step={0.1}
        />
      </ParameterCard>
    </div>

    {/* Calculated metrics */}
    <div className="glass-card p-5 space-y-1">
      <h3 className="font-display text-sm font-semibold tracking-wide uppercase text-foreground/80 mb-3">
        Métricas Calculadas
      </h3>
      <MetricDisplay label="Horas Investidas (Z)" value={results.horasInvestidas} suffix="h" />
      <MetricDisplay label="Custo Médio dos Envolvidos (AA)" value={`R$ ${results.custoMedioEnvolvidos.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} />
      <MetricDisplay label="Correção Dias (AB)" value={results.correcaoDias} />
      <MetricDisplay label="FTE Investido (AC)" value={results.fteInvestido} />
      <MetricDisplay label="Custo da Transação (AD)" value={`R$ ${results.custoTransacao.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} />
      <MetricDisplay label="Transações por FTE (AE)" value={results.transacoesPorFTE} />
      <MetricDisplay label="Custo por FTE (AF)" value={`R$ ${results.custoPorFTE.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} />
      <MetricDisplay label="Custo de Retrabalho (W)" value={`R$ ${results.custoRetrabalho.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} />
    </div>
  </div>
);

export default MetricsSection;
