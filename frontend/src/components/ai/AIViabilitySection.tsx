import { Scale, FileInput, RefreshCw, Monitor, ShieldAlert, Link, BrainCircuit } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import ParameterCard from "@/components/ParameterCard";
import {
  AIInputs,
  AIResults,
  RACIOCINIO_OPTIONS,
  ENTRADA_DADOS_OPTIONS,
  ESTABILIDADE_OPTIONS,
  CAPTCHA_OPTIONS,
} from "@/lib/ai-calculator";

interface Props {
  inputs: AIInputs;
  update: <K extends keyof AIInputs>(key: K, value: AIInputs[K]) => void;
  results: AIResults;
}

function ResultBadge({ value }: { value: string | number }) {
  const str = String(value);
  if (str === "") return null;
  const isGood = str === "Viável" || str === "0";
  const isBad = str.includes("Baixa") || str.includes("Aguardar");
  let variant: "default" | "destructive" | "outline" | "secondary" = "default";
  if (isBad) variant = "destructive";
  else if (!isGood) variant = "outline";
  return (
    <Badge variant={variant} className="text-xs font-display">
      {str}
    </Badge>
  );
}

const AIViabilitySection = ({ inputs, update, results }: Props) => (
  <div className="space-y-4">
    <div className="grid sm:grid-cols-2 gap-4">
      <ParameterCard icon={<Link className="w-4 h-4" />} title="Link da Especificação Funcional">
        <Input
          value={inputs.linkEspecificacao}
          onChange={(e) => update("linkEspecificacao", e.target.value)}
          placeholder="https://..."
          className="bg-muted border-border"
        />
      </ParameterCard>

      <ParameterCard icon={<BrainCircuit className="w-4 h-4" />} title="H. Nível de Raciocínio Necessário">
        <Select value={inputs.nivelRaciocinio} onValueChange={(v) => update("nivelRaciocinio", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {RACIOCINIO_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {results.resultadoRaciocinio !== "" && (
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-muted-foreground">N. Resultado Raciocínio:</span>
            <ResultBadge value={results.resultadoRaciocinio} />
          </div>
        )}
      </ParameterCard>

      <ParameterCard icon={<FileInput className="w-4 h-4" />} title="I. Entrada de Dados">
        <Select value={inputs.entradaDados} onValueChange={(v) => update("entradaDados", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {ENTRADA_DADOS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {results.resultadoEntrada !== "" && (
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-muted-foreground">O. Resultado Entrada:</span>
            <ResultBadge value={results.resultadoEntrada} />
          </div>
        )}
      </ParameterCard>

      <ParameterCard icon={<RefreshCw className="w-4 h-4" />} title="J. Estabilidade do Processo">
        <Select value={inputs.estabilidadeProcesso} onValueChange={(v) => update("estabilidadeProcesso", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {ESTABILIDADE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {results.resultadoEstabProcesso !== "" && (
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-muted-foreground">P. Resultado Estab. Processo:</span>
            <ResultBadge value={results.resultadoEstabProcesso} />
          </div>
        )}
      </ParameterCard>

      <ParameterCard icon={<Monitor className="w-4 h-4" />} title="K. Estabilidade dos Sistemas">
        <Select value={inputs.estabilidadeSistemas} onValueChange={(v) => update("estabilidadeSistemas", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {ESTABILIDADE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {results.resultadoEstabSistemas !== "" && (
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-muted-foreground">Q. Resultado Estab. Sistemas:</span>
            <ResultBadge value={results.resultadoEstabSistemas} />
          </div>
        )}
      </ParameterCard>

      <ParameterCard icon={<ShieldAlert className="w-4 h-4" />} title="Necessidade de Autenticação Avançada?">
        <Select value={inputs.autenticacaoAvancada} onValueChange={(v) => update("autenticacaoAvancada", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {CAPTCHA_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {results.recomendacaoAutenticacao && (
          <p className="text-xs text-destructive mt-2 leading-relaxed">
            {results.recomendacaoAutenticacao}
          </p>
        )}
      </ParameterCard>

      {/* Overall viability */}
      <div className="glass-card p-5 flex flex-col items-center justify-center gap-2">
        <p className="text-xs text-muted-foreground font-display uppercase tracking-widest">
          R. Viabilidade Geral
        </p>
        {results.viabilidade ? (
          <>
            <Badge
              variant={results.viabilidade === "Viável" ? "default" : "destructive"}
              className="text-sm px-4 py-1 font-display"
            >
              {results.viabilidade}
            </Badge>
            <p className="text-xs text-muted-foreground text-center mt-1">
              Resultado da Viabilidade: <span className="font-semibold text-foreground">{results.resultadoViabilidade.toFixed(2)}</span>
            </p>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">Preencha todos os campos</span>
        )}
      </div>
    </div>
  </div>
);

export default AIViabilitySection;
