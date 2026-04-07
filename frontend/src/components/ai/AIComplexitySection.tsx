import {
  BrainCircuit,
  Footprints,
  AlertCircle,
  AppWindow,
  Plug,
  FileText,
  Scan,
  Database,
  RefreshCw,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ParameterCard from "@/components/ParameterCard";
import {
  AIInputs,
  AIResults,
  AI_APRENDIZADO_OPTIONS,
  AI_ETAPAS_OPTIONS,
  AI_DIFICULDADE_OPTIONS,
  AI_APLICACOES_OPTIONS,
  AI_APIS_OPTIONS,
  ESCANEADOS_OPTIONS,
  AI_NAO_ESTRUTURADO_OPTIONS,
} from "@/lib/ai-calculator";

interface Props {
  inputs: AIInputs;
  update: <K extends keyof AIInputs>(key: K, value: AIInputs[K]) => void;
  results: AIResults;
}

function ScoreBadge({ value }: { value: number | string }) {
  if (value === "") return null;
  return (
    <Badge variant="outline" className="text-xs font-display">
      {String(value)}
    </Badge>
  );
}

const AIComplexitySection = ({ inputs, update, results }: Props) => (
  <div className="grid sm:grid-cols-2 gap-4">
    <ParameterCard icon={<RefreshCw className="w-4 h-4" />} title="AJ. Necessita Aprendizado Contínuo?">
      <Select value={inputs.aprendizadoContinuo} onValueChange={(v) => update("aprendizadoContinuo", v)}>
        <SelectTrigger className="bg-muted border-border">
          <SelectValue placeholder="Selecione..." />
        </SelectTrigger>
        <SelectContent>
          {AI_APRENDIZADO_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-xs text-muted-foreground">AS. Score:</span>
        <ScoreBadge value={results.resultadoAprendizado} />
      </div>
    </ParameterCard>

    <ParameterCard icon={<Footprints className="w-4 h-4" />} title="AK. Quantidade de Etapas">
      <Select value={inputs.qtdEtapas} onValueChange={(v) => update("qtdEtapas", v)}>
        <SelectTrigger className="bg-muted border-border">
          <SelectValue placeholder="Selecione..." />
        </SelectTrigger>
        <SelectContent>
          {AI_ETAPAS_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-xs text-muted-foreground">AT. Score:</span>
        <ScoreBadge value={results.resultadoEtapas} />
      </div>
    </ParameterCard>

    <ParameterCard icon={<BrainCircuit className="w-4 h-4" />} title="AL. Dificuldade das Decisões">
      <Select value={inputs.dificuldadeDecisoes} onValueChange={(v) => update("dificuldadeDecisoes", v)}>
        <SelectTrigger className="bg-muted border-border">
          <SelectValue placeholder="Selecione..." />
        </SelectTrigger>
        <SelectContent>
          {AI_DIFICULDADE_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-xs text-muted-foreground">AU. Score:</span>
        <ScoreBadge value={results.resultadoDificuldade} />
      </div>
    </ParameterCard>

    <ParameterCard icon={<AlertCircle className="w-4 h-4" />} title="AM. Casos Incompletos (%)">
      <Input
        type="number"
        value={inputs.mediaCasosIncompletos}
        onChange={(e) => update("mediaCasosIncompletos", Number(e.target.value))}
        className="bg-muted border-border"
        min={0}
        max={100}
        step={0.1}
      />
    </ParameterCard>

    <ParameterCard icon={<AppWindow className="w-4 h-4" />} title="AN. Nº de Aplicações / Sistemas">
      <Select value={inputs.qtdAplicacoes} onValueChange={(v) => update("qtdAplicacoes", v)}>
        <SelectTrigger className="bg-muted border-border">
          <SelectValue placeholder="Selecione..." />
        </SelectTrigger>
        <SelectContent>
          {AI_APLICACOES_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-xs text-muted-foreground">AV. Score:</span>
        <ScoreBadge value={results.resultadoAplicacoes} />
      </div>
    </ParameterCard>

    <ParameterCard icon={<Plug className="w-4 h-4" />} title="AO. APIs e Serviços Externos Integrados">
      <Select value={inputs.apisIntegrados} onValueChange={(v) => update("apisIntegrados", v)}>
        <SelectTrigger className="bg-muted border-border">
          <SelectValue placeholder="Selecione..." />
        </SelectTrigger>
        <SelectContent>
          {AI_APIS_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-xs text-muted-foreground">AW. Score:</span>
        <ScoreBadge value={results.resultadoAPIs} />
      </div>
    </ParameterCard>

    <ParameterCard icon={<FileText className="w-4 h-4" />} title="AP. % Dados de Entrada Digital">
      <Input
        type="number"
        value={inputs.percentualDigital}
        onChange={(e) => update("percentualDigital", Number(e.target.value))}
        className="bg-muted border-border"
        min={0}
        max={100}
        step={1}
      />
    </ParameterCard>

    <ParameterCard icon={<Scan className="w-4 h-4" />} title="AQ. Dados Escaneados (OCR)">
      <Select value={inputs.dadosEscaneados} onValueChange={(v) => update("dadosEscaneados", v)}>
        <SelectTrigger className="bg-muted border-border">
          <SelectValue placeholder="Selecione..." />
        </SelectTrigger>
        <SelectContent>
          {ESCANEADOS_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-xs text-muted-foreground">AX. Score:</span>
        <ScoreBadge value={results.resultadoEscaneados} />
      </div>
    </ParameterCard>

    <ParameterCard icon={<Database className="w-4 h-4" />} title="AR. % Dados Não Estruturados (tratáveis por LLM)">
      <Select value={inputs.percentualNaoEstruturado} onValueChange={(v) => update("percentualNaoEstruturado", v)}>
        <SelectTrigger className="bg-muted border-border">
          <SelectValue placeholder="Selecione..." />
        </SelectTrigger>
        <SelectContent>
          {AI_NAO_ESTRUTURADO_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-xs text-muted-foreground">AY. Score:</span>
        <ScoreBadge value={results.resultadoNaoEstruturado} />
      </div>
    </ParameterCard>
  </div>
);

export default AIComplexitySection;
