import {
  ClipboardCheck,
  FileText,
  Workflow,
  Table2,
  AlertTriangle,
  Calculator,
  GraduationCap,
  Clock,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import ParameterCard from "@/components/ParameterCard";
import MarkdownField from "@/components/ai/MarkdownField";
import {
  AIInputs,
  AnaliseTecnica,
  ScorecardItem,
  Nota,
  VEREDITO_OPTIONS,
  SCORECARD_CRITERIOS,
  NOTA_OPTIONS,
  deriveAnaliseTecnica,
  blankAnaliseTecnica,
} from "@/lib/ai-calculator";

interface Props {
  inputs: AIInputs;
  update: <K extends keyof AIInputs>(key: K, value: AIInputs[K]) => void;
}

function ReadOnlyStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-muted/40 px-3 py-2">
      <span className="text-primary">{icon}</span>
      <div>
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="font-display text-sm font-semibold text-foreground">{value}</div>
      </div>
    </div>
  );
}

const AITechnicalAnalysisSection = ({ inputs, update }: Props) => {
  const a: AnaliseTecnica = inputs.analiseTecnica ?? blankAnaliseTecnica();
  const derived = deriveAnaliseTecnica(a);

  const setField = <K extends keyof AnaliseTecnica>(key: K, value: AnaliseTecnica[K]) =>
    update("analiseTecnica", { ...a, [key]: value });

  const setScorecard = (idx: number, patch: Partial<ScorecardItem>) => {
    const scorecard = a.scorecard.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    update("analiseTecnica", { ...a, scorecard });
  };

  return (
    <div className="space-y-4">
      {/* 1. Parecer Executivo de Viabilidade */}
      <ParameterCard icon={<ClipboardCheck className="w-4 h-4" />} title="1. Parecer Executivo de Viabilidade">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Veredito</label>
            <Select value={a.veredito} onValueChange={(v) => setField("veredito", v)}>
              <SelectTrigger className="bg-muted border-border">
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {VEREDITO_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ReadOnlyStat
            icon={<GraduationCap className="w-4 h-4" />}
            label="Senioridade Recomendada"
            value={derived.senioridade}
          />
          <ReadOnlyStat
            icon={<Calculator className="w-4 h-4" />}
            label="Total de Pontos (Score)"
            value={String(derived.score)}
          />
          <ReadOnlyStat
            icon={<Clock className="w-4 h-4" />}
            label="Estimativa de Esforço"
            value={`${derived.esforcoHoras} horas`}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs text-muted-foreground">Justificativa</label>
          <Textarea
            value={a.justificativa}
            onChange={(e) => setField("justificativa", e.target.value)}
            rows={4}
            placeholder="Fundamente o veredito..."
            className="bg-muted border-border text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs text-muted-foreground">Sugestão de PoC</label>
          <Textarea
            value={a.sugestaoPoC}
            onChange={(e) => setField("sugestaoPoC", e.target.value)}
            rows={3}
            placeholder="Prova de conceito sugerida..."
            className="bg-muted border-border text-sm"
          />
        </div>
      </ParameterCard>

      {/* 2. Definição do Projeto */}
      <ParameterCard icon={<FileText className="w-4 h-4" />} title="2. Definição do Projeto">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Escopo</label>
            <MarkdownField value={a.escopo} onChange={(v) => setField("escopo", v)} placeholder="Escopo do projeto..." />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Premissas</label>
            <MarkdownField value={a.premissas} onChange={(v) => setField("premissas", v)} placeholder="- Premissa 1&#10;- Premissa 2" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Restrições</label>
            <MarkdownField value={a.restricoes} onChange={(v) => setField("restricoes", v)} placeholder="- Restrição 1&#10;- Restrição 2" />
          </div>
        </div>
      </ParameterCard>

      {/* 3. Arquitetura e Análise do Fluxo */}
      <ParameterCard icon={<Workflow className="w-4 h-4" />} title="3. Arquitetura e Análise do Fluxo">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Dinâmica de Execução</label>
            <Textarea
              value={a.dinamicaExecucao}
              onChange={(e) => setField("dinamicaExecucao", e.target.value)}
              rows={4}
              placeholder="Como a automação é disparada e executada..."
              className="bg-muted border-border text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Análise Passo a Passo</label>
            <MarkdownField
              value={a.analisePassoAPasso}
              onChange={(v) => setField("analisePassoAPasso", v)}
              rows={6}
              placeholder="1. Passo um&#10;2. Passo dois"
            />
          </div>
        </div>
      </ParameterCard>

      {/* 4. Avaliação de Complexidade (Scorecard) */}
      <ParameterCard icon={<Table2 className="w-4 h-4" />} title="4. Avaliação de Complexidade (Scorecard)">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[32%]">Critério</TableHead>
              <TableHead className="w-[120px]">Nota</TableHead>
              <TableHead>Justificativa</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SCORECARD_CRITERIOS.map((criterio, idx) => {
              const item = a.scorecard[idx] ?? { nota: null, justificativa: "" };
              const notaPreenchida = item.nota != null;
              const faltaJustificativa = notaPreenchida && !item.justificativa.trim();
              return (
                <TableRow key={criterio}>
                  <TableCell className="align-top text-sm font-medium">
                    {idx + 1}. {criterio}
                  </TableCell>
                  <TableCell className="align-top">
                    <Select
                      value={item.nota != null ? String(item.nota) : ""}
                      onValueChange={(v) => setScorecard(idx, { nota: Number(v) as Nota })}
                    >
                      <SelectTrigger className="bg-muted border-border w-[90px]">
                        <SelectValue placeholder="—" />
                      </SelectTrigger>
                      <SelectContent>
                        {NOTA_OPTIONS.map((n) => (
                          <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="align-top">
                    <Textarea
                      value={item.justificativa}
                      onChange={(e) => setScorecard(idx, { justificativa: e.target.value })}
                      rows={2}
                      placeholder={notaPreenchida ? "Obrigatória" : "Opcional"}
                      className={`bg-muted border-border text-sm ${faltaJustificativa ? "border-destructive" : ""}`}
                    />
                    {faltaJustificativa && (
                      <p className="text-[11px] text-destructive mt-1">Justificativa obrigatória quando a nota é preenchida.</p>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <div className="flex items-center gap-2 mt-3 text-sm">
          <span className="text-muted-foreground">Total de Pontos:</span>
          <span className="font-display font-semibold">{derived.score}</span>
          <span className="text-muted-foreground ml-4">Esforço:</span>
          <span className="font-display font-semibold">{derived.esforcoHoras} h</span>
        </div>
      </ParameterCard>

      {/* 5. Matriz de Impedimentos e Riscos */}
      <ParameterCard icon={<AlertTriangle className="w-4 h-4" />} title="5. Matriz de Impedimentos e Riscos">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Impedimentos (Bloqueios Atuais)</label>
            <Textarea
              value={a.impedimentos}
              onChange={(e) => setField("impedimentos", e.target.value)}
              rows={4}
              placeholder="Bloqueios que impedem o início..."
              className="bg-muted border-border text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Riscos e Pontos de Atenção</label>
            <Textarea
              value={a.riscos}
              onChange={(e) => setField("riscos", e.target.value)}
              rows={4}
              placeholder="Riscos e pontos de atenção..."
              className="bg-muted border-border text-sm"
            />
          </div>
        </div>
      </ParameterCard>
    </div>
  );
};

export default AITechnicalAnalysisSection;
