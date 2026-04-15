import { useState, useEffect } from "react";
import { Download, Save, FlaskConical, PlusCircle, Loader2 } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import BasicInfoSection from "./rpa/BasicInfoSection";
import ViabilitySection from "./rpa/ViabilitySection";
import MetricsSection from "./rpa/MetricsSection";
import ComplexitySection from "./rpa/ComplexitySection";
import EstimatePanel from "./rpa/EstimatePanel";
import ExecutiveDashboard from "./rpa/ExecutiveDashboard";
import SavedEstimatesTab from "./rpa/SavedEstimatesTab";
import { RPAInputs, calculateRPA, DEFAULT_RPA_INPUTS } from "@/lib/rpa-calculator";
import { exportToCSV } from "@/lib/export-utils";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/hooks/useSettings";
import { apiSaveEstimate, apiUpdateEstimate } from "@/lib/api";

interface Props {
  pendingEdit?: { inputs: RPAInputs; id: string } | null;
  onEditLoaded?: () => void;
  onSaved?: () => void;
}

const RPACalculatorForm = ({ pendingEdit, onEditLoaded, onSaved }: Props) => {
  const { user } = useAuth();
  const { settings } = useSettings();

  const fillNum = (key: string, fallback: number): number | undefined => {
    const v = settings[key];
    if (v === undefined) return fallback;      // settings not loaded yet → use hardcoded default
    if (v === "__skip__" || v.trim() === "") return undefined; // user chose "Não preencher"
    return Number(v);
  };

  const fillSel = (key: string, fallback: string): string | undefined => {
    const v = settings[key];
    if (v === undefined) return fallback;
    if (v === "__skip__") return undefined;
    return v;
  };

  const buildMock = (email: string): RPAInputs => {
    const base: RPAInputs = { ...DEFAULT_RPA_INPUTS, responsavel: email };
    const overrides: Partial<RPAInputs> = {};
    // Viability
    const dr  = fillSel("fill_decisaoRegras",        "exclusivamente_regras"); if (dr  !== undefined) overrides.decisaoRegras        = dr;
    const mp2 = fillSel("fill_mudancaProcesso",      "nenhuma");               if (mp2 !== undefined) overrides.mudancaProcesso      = mp2;
    const ms  = fillSel("fill_mudancaSistema",       "nenhuma");               if (ms  !== undefined) overrides.mudancaSistema       = ms;
    // Shared - entry/scan
    const s   = fillSel("fill_entradaDados",         "digital_estruturado");   if (s   !== undefined) overrides.entradaDados         = s;
    const c   = fillSel("fill_captcha",              "nao");                   if (c   !== undefined) overrides.captcha              = c;
    const d   = fillSel("fill_dadosEscaneados",      "nao");                   if (d   !== undefined) overrides.dadosEscaneados      = d;
    // Shared - metrics
    const fr  = fillSel("fill_frequencia",           "mensal");                if (fr  !== undefined) overrides.frequencia           = fr;
    const vt  = fillNum("fill_volumeTransacoes",     0);                       if (vt  !== undefined) overrides.volumeTransacoes     = vt;
    const tt  = fillNum("fill_tempoMedioTransacao",  0);                       if (tt  !== undefined) overrides.tempoMedioTransacao  = tt;
    const qc  = fillNum("fill_qtdColaboradores",     0);                       if (qc  !== undefined) overrides.qtdColaboradores     = qc;
    const ct  = fillNum("fill_custoTotalMensal",     0);                       if (ct  !== undefined) overrides.custoTotalMensal     = ct;
    const me  = fillNum("fill_mediaErrosHumanos",    0);                       if (me  !== undefined) overrides.mediaErrosHumanos    = me;
    // Shared - complexity
    const mc  = fillNum("fill_mediaCasosIncompletos",0);                       if (mc  !== undefined) overrides.mediaCasosIncompletos= mc;
    // RPA complexity
    const pp  = fillSel("fill_picosProcesso",        "sem_picos");             if (pp  !== undefined) overrides.picosProcesso        = pp;
    const qe  = fillSel("fill_rpa_qtdEtapas",        "1_50");                 if (qe  !== undefined) overrides.qtdEtapas            = qe;
    const dd  = fillSel("fill_rpa_dificuldadeDecisoes","linear");              if (dd  !== undefined) overrides.dificuldadeDecisoes  = dd;
    const qa  = fillSel("fill_rpa_qtdAplicacoes",    "1");                     if (qa  !== undefined) overrides.qtdAplicacoes        = qa;
    const cv  = fillSel("fill_citrixVDI",            "nao");                   if (cv  !== undefined) overrides.citrixVDI            = cv;
    const pe  = fillSel("fill_percentualEstruturado","80_mais");               if (pe  !== undefined) overrides.percentualEstruturado= pe;
    // Shared - estimate
    const ch  = fillNum("fill_cargaHorariaDiaria",   8);                       if (ch  !== undefined) overrides.cargaHorariaDiaria  = ch;
    const md  = fillNum("fill_mediaDiasMes",         22);                       if (md  !== undefined) overrides.mediaDiasMes        = md;
    const pd  = fillNum("fill_percentualDigital",   100);                       if (pd  !== undefined) overrides.percentualDigital   = pd;
    const dc  = fillNum("fill_documentacao",         20);                       if (dc  !== undefined) overrides.documentacao        = dc;
    const hm  = fillNum("fill_homologacao",          20);                       if (hm  !== undefined) overrides.homologacao         = hm;
    const oa  = fillNum("fill_operacaoAssistida",    16);                       if (oa  !== undefined) overrides.operacaoAssistida   = oa;
    const ah  = fillNum("fill_acrescimoHoras",        0);                       if (ah  !== undefined) overrides.acrescimoHoras      = ah;
    const mp  = fillNum("fill_margemPercentual",     10);                       if (mp  !== undefined) overrides.margemPercentual    = mp;
    const ps  = fillNum("fill_percentualSustentacao",4.5);                      if (ps  !== undefined) overrides.percentualSustentacao= ps;
    const cr  = fillNum("fill_custoMedioRPA",       200);                       if (cr  !== undefined) overrides.custoMedioRPA       = cr;
    return { ...base, ...overrides };
  };

  const blankInputs = (): RPAInputs => ({ ...DEFAULT_RPA_INPUTS, responsavel: (user?.email ?? "").toLowerCase() });
  const [inputs, setInputs] = useState<RPAInputs>(blankInputs);
  const [activeTab, setActiveTab] = useState("info");
  const [savedKey, setSavedKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const results = calculateRPA(inputs);

  const update = <K extends keyof RPAInputs>(key: K, value: RPAInputs[K]) =>
    setInputs((prev) => ({ ...prev, [key]: value }));

  const handleExport = () => {
    exportToCSV(inputs, results);
    toast({ title: "Exportado!", description: "Arquivo CSV gerado com sucesso." });
  };

  const validateRPA = (): string[] => {
    const e: string[] = [];
    if (!inputs.cliente)          e.push("Cliente não preenchido");
    if (!inputs.area)             e.push("Área não preenchida");
    if (!inputs.nomeAutomacao)    e.push("Nome da Automação não preenchido");
    if (!inputs.responsavel)      e.push("Responsável não preenchido");
    if (!inputs.frequencia)       e.push("Frequência não selecionada (Métricas)");
    if (!inputs.volumeTransacoes || inputs.volumeTransacoes <= 0)
      e.push("Volume de Transações deve ser maior que 0 (Métricas)");
    if (!inputs.tempoMedioTransacao || inputs.tempoMedioTransacao <= 0)
      e.push("Tempo Médio/Transação deve ser maior que 0 (Métricas)");
    if (!inputs.qtdColaboradores || inputs.qtdColaboradores <= 0)
      e.push("Qtd. Colaboradores deve ser maior que 0 (Métricas)");
    if (!inputs.custoTotalMensal || inputs.custoTotalMensal <= 0)
      e.push("Custo Total Mensal deve ser maior que 0 (Métricas)");
    if (!inputs.decisaoRegras)    e.push("Decisão por Regras não selecionada (Viabilidade)");
    if (!inputs.entradaDados)     e.push("Entrada de Dados não selecionada (Viabilidade)");
    if (!inputs.mudancaProcesso)  e.push("Mudança de Processo não selecionada (Viabilidade)");
    if (!inputs.mudancaSistema)   e.push("Mudança de Sistema não selecionada (Viabilidade)");
    return e;
  };

  const handleSave = async () => {
    const errors = validateRPA();
    if (errors.length > 0) {
      toast({
        title: "Campos obrigatórios não preenchidos",
        description: errors.join(" • "),
        variant: "destructive",
      });
      return;
    }
    if (saving) return;
    setSaving(true);
    const payload = { type: "rpa", ...inputs };
    try {
      if (editingId) {
        await apiUpdateEstimate(editingId, payload);
        setEditingId(null);
        toast({ title: "Salvo!", description: "Estimativa atualizada com sucesso." });
      } else {
        await apiSaveEstimate(payload);
        toast({ title: "Salvo!", description: "Estimativa salva com sucesso." });
        setInputs(blankInputs());
        setActiveTab("info");
      }
      setSavedKey((k) => k + 1);
      onSaved?.();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (savedInputs: RPAInputs, estimateId: string) => {
    setInputs(savedInputs);
    setEditingId(estimateId);
    setActiveTab("info");
    toast({ title: "Estimativa carregada", description: "Edite os parâmetros. Ao salvar, o registro será sobrescrito." });
  };

  useEffect(() => {
    if (pendingEdit) {
      handleEdit(pendingEdit.inputs, pendingEdit.id);
      onEditLoaded?.();
    }
  }, [pendingEdit]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 justify-end">
        {editingId && (
          <Badge className="bg-primary/10 text-primary border-primary/20 text-xs font-display">
            Editando estimativa
          </Badge>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => { setInputs(blankInputs()); setEditingId(null); setActiveTab("info"); }}
          className="font-display text-xs"
        >
          <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
          Nova Estimativa
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="sm" onClick={() => { setInputs(buildMock(user?.email ?? "")); toast({ title: "Campos preenchidos", description: "Os valores padrão foram aplicados. Revise antes de salvar." }); }} className="font-display text-xs text-muted-foreground border-dashed">
              <FlaskConical className="w-3.5 h-3.5 mr-1.5" />
              Preencher campos
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-[220px] text-center text-xs">
            Preenche automaticamente os campos padrão para agilizar o cadastro. Revise e ajuste os valores antes de salvar.
          </TooltipContent>
        </Tooltip>
        <Button variant="outline" size="sm" onClick={handleExport} className="font-display text-xs">
          <Download className="w-3.5 h-3.5 mr-1.5" />
          Exportar CSV
        </Button>
        <Button size="sm" onClick={handleSave} disabled={saving} className="font-display text-xs">
          {saving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
          {editingId ? "Salvar Alterações" : "Salvar Estimativa"}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid grid-cols-7 w-full bg-muted/50">
          <TabsTrigger value="info" className="font-display text-xs">Informações</TabsTrigger>
          <TabsTrigger value="viability" className="font-display text-xs">Viabilidade</TabsTrigger>
          <TabsTrigger value="metrics" className="font-display text-xs">Métricas</TabsTrigger>
          <TabsTrigger value="complexity" className="font-display text-xs">Complexidade</TabsTrigger>
          <TabsTrigger value="estimate" className="font-display text-xs">Estimativa</TabsTrigger>
          <TabsTrigger value="dashboard" className="font-display text-xs">Dashboard</TabsTrigger>
          <TabsTrigger value="saved" className="font-display text-xs">Salvos</TabsTrigger>
        </TabsList>

        <TabsContent value="info">
          <BasicInfoSection inputs={inputs} update={update} />
        </TabsContent>
        <TabsContent value="viability">
          <ViabilitySection inputs={inputs} update={update} results={results} />
        </TabsContent>
        <TabsContent value="metrics">
          <MetricsSection inputs={inputs} update={update} results={results} />
        </TabsContent>
        <TabsContent value="complexity">
          <ComplexitySection inputs={inputs} update={update} results={results} />
        </TabsContent>
        <TabsContent value="estimate">
          <EstimatePanel inputs={inputs} update={update} results={results} />
        </TabsContent>
        <TabsContent value="dashboard">
          <ExecutiveDashboard inputs={inputs} results={results} />
        </TabsContent>
        <TabsContent value="saved">
          <SavedEstimatesTab key={savedKey} onEdit={handleEdit} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default RPACalculatorForm;
