import {
  TrendingUp,
  Footprints,
  BrainCircuit,
  AlertCircle,
  AppWindow,
  MonitorSmartphone,
  Scan,
  Database,
  FileText,
  Hand,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
  RPAInputs,
  RPAResults,
  PICOS_OPTIONS,
  ETAPAS_OPTIONS,
  DIFICULDADE_OPTIONS,
  APLICACOES_OPTIONS,
  CITRIX_OPTIONS,
  ESCANEADOS_OPTIONS,
  ESTRUTURADO_OPTIONS,
  TIPOS_ACOES_OPTIONS,
} from "@/lib/rpa-calculator";

interface Props {
  inputs: RPAInputs;
  update: <K extends keyof RPAInputs>(key: K, value: RPAInputs[K]) => void;
  results: RPAResults;
}

function ScoreBadge({ value }: { value: number | string }) {
  return (
    <Badge variant="outline" className="text-xs font-display">
      {String(value)}
    </Badge>
  );
}

const ComplexitySection = ({ inputs, update, results }: Props) => {
  const toggleAcao = (value: string) => {
    const current = inputs.tiposAcoes;
    const updated = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    update("tiposAcoes", updated);
  };

  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <ParameterCard icon={<TrendingUp className="w-4 h-4" />} title="Picos do Processo">
        <Select value={inputs.picosProcesso} onValueChange={(v) => update("picosProcesso", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {PICOS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-muted-foreground">Score:</span>
          <ScoreBadge value={results.resultado5} />
        </div>
      </ParameterCard>

      <ParameterCard icon={<Footprints className="w-4 h-4" />} title="Quantidade de Etapas">
        <Select value={inputs.qtdEtapas} onValueChange={(v) => update("qtdEtapas", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {ETAPAS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-muted-foreground">Score:</span>
          <ScoreBadge value={results.resultado6} />
        </div>
      </ParameterCard>

      <ParameterCard icon={<BrainCircuit className="w-4 h-4" />} title="Dificuldade das Decisões">
        <Select value={inputs.dificuldadeDecisoes} onValueChange={(v) => update("dificuldadeDecisoes", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {DIFICULDADE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-muted-foreground">Score:</span>
          <ScoreBadge value={results.resultado7} />
        </div>
      </ParameterCard>

      <ParameterCard icon={<AlertCircle className="w-4 h-4" />} title="Casos Incompletos (%)">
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

      <ParameterCard icon={<AppWindow className="w-4 h-4" />} title="Nº de Aplicações / Sistemas">
        <Select value={inputs.qtdAplicacoes} onValueChange={(v) => update("qtdAplicacoes", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {APLICACOES_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-muted-foreground">Score:</span>
          <ScoreBadge value={results.resultado8} />
        </div>
      </ParameterCard>

      <ParameterCard icon={<MonitorSmartphone className="w-4 h-4" />} title="Citrix / VDI">
        <Select value={inputs.citrixVDI} onValueChange={(v) => update("citrixVDI", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {CITRIX_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-muted-foreground">Multiplicador:</span>
          <ScoreBadge value={results.resultado9} />
        </div>
      </ParameterCard>

      <ParameterCard icon={<FileText className="w-4 h-4" />} title="% Dados de Entrada Digital">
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

      <ParameterCard icon={<Scan className="w-4 h-4" />} title="Dados Escaneados (OCR)">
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
          <span className="text-xs text-muted-foreground">Multiplicador:</span>
          <ScoreBadge value={results.resultado10} />
        </div>
      </ParameterCard>

      <ParameterCard icon={<Database className="w-4 h-4" />} title="% Dados Estruturados">
        <Select value={inputs.percentualEstruturado} onValueChange={(v) => update("percentualEstruturado", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {ESTRUTURADO_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-muted-foreground">Score:</span>
          <ScoreBadge value={results.resultado11} />
        </div>
      </ParameterCard>

      <div className="sm:col-span-2">
        <ParameterCard icon={<Hand className="w-4 h-4" />} title="Tipos de Ações nos Dados">
          <div className="flex flex-wrap gap-3">
            {TIPOS_ACOES_OPTIONS.map((o) => (
              <label
                key={o.value}
                className="flex items-center gap-2 cursor-pointer text-sm text-secondary-foreground"
              >
                <Checkbox
                  checked={inputs.tiposAcoes.includes(o.value)}
                  onCheckedChange={() => toggleAcao(o.value)}
                />
                {o.label}
              </label>
            ))}
          </div>
        </ParameterCard>
      </div>
    </div>
  );
};

export default ComplexitySection;
