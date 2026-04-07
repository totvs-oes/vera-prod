import { Scale, FileInput, RefreshCw, Monitor, ShieldAlert, Link } from "lucide-react";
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
  RPAInputs,
  RPAResults,
  DECISAO_OPTIONS,
  ENTRADA_DADOS_OPTIONS,
  ESTABILIDADE_OPTIONS,
  CAPTCHA_OPTIONS,
} from "@/lib/rpa-calculator";

interface Props {
  inputs: RPAInputs;
  update: <K extends keyof RPAInputs>(key: K, value: RPAInputs[K]) => void;
  results: RPAResults;
}

function ResultBadge({ value }: { value: string | number }) {
  const str = String(value);
  const isGood = str === "Viável" || str === "0";
  const isBad = str.includes("Baixa") || str === "Aguardar Alterações";
  const isWarning = str.includes("Digitalize") || str === "0.2" || str === "0.4";

  let variant: "default" | "destructive" | "outline" | "secondary" = "default";
  if (isBad) variant = "destructive";
  else if (isWarning) variant = "outline";
  else if (isGood) variant = "default";

  return (
    <Badge variant={variant} className="text-xs font-display">
      {str}
    </Badge>
  );
}

const ViabilitySection = ({ inputs, update, results }: Props) => (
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

      <ParameterCard icon={<Scale className="w-4 h-4" />} title="Tipo de Decisão">
        <Select value={inputs.decisaoRegras} onValueChange={(v) => update("decisaoRegras", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {DECISAO_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-muted-foreground">Resultado:</span>
          <ResultBadge value={results.resultado1} />
        </div>
      </ParameterCard>

      <ParameterCard icon={<FileInput className="w-4 h-4" />} title="Entrada de Dados">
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
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-muted-foreground">Resultado:</span>
          <ResultBadge value={results.resultado2} />
        </div>
      </ParameterCard>

      <ParameterCard icon={<RefreshCw className="w-4 h-4" />} title="Estabilidade do Processo">
        <Select value={inputs.mudancaProcesso} onValueChange={(v) => update("mudancaProcesso", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {ESTABILIDADE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-muted-foreground">Resultado:</span>
          <ResultBadge value={results.resultado3} />
        </div>
      </ParameterCard>

      <ParameterCard icon={<Monitor className="w-4 h-4" />} title="Estabilidade dos Sistemas">
        <Select value={inputs.mudancaSistema} onValueChange={(v) => update("mudancaSistema", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {ESTABILIDADE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-muted-foreground">Resultado:</span>
          <ResultBadge value={results.resultado4} />
        </div>
      </ParameterCard>

      <ParameterCard icon={<ShieldAlert className="w-4 h-4" />} title="Utilização de CAPTCHA">
        <Select value={inputs.captcha} onValueChange={(v) => update("captcha", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {CAPTCHA_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {results.recomendacaoCaptcha && (
          <p className="text-xs text-destructive mt-2 leading-relaxed">
            {results.recomendacaoCaptcha}
          </p>
        )}
      </ParameterCard>

      {/* Overall viability */}
      <div className="glass-card p-5 flex flex-col items-center justify-center gap-2">
        <p className="text-xs text-muted-foreground font-display uppercase tracking-widest">
          Viabilidade Geral
        </p>
        <Badge
          variant={results.viabilidade === "Viável" ? "default" : "destructive"}
          className="text-sm px-4 py-1 font-display"
        >
          {results.viabilidade}
        </Badge>
        <p className="text-xs text-muted-foreground text-center mt-1">
          Resultado da Viabilidade (Score): <span className="font-semibold text-foreground">{results.resultadoViabilidade.toFixed(2)}</span>
        </p>
      </div>
    </div>
  </div>
);

export default ViabilitySection;
