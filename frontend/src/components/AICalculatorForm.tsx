import { useState, useEffect } from "react";
import { Download, Save, FlaskConical, PlusCircle, Loader2, FileText } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import AIBasicInfoSection from "./ai/AIBasicInfoSection";
import AIViabilitySection from "./ai/AIViabilitySection";
import AIMetricsSection from "./ai/AIMetricsSection";
import AIComplexitySection from "./ai/AIComplexitySection";
import AIEstimatePanel from "./ai/AIEstimatePanel";
import AITechnicalAnalysisSection from "./ai/AITechnicalAnalysisSection";
import AIDashboard from "./ai/AIDashboard";
import SavedEstimatesTab from "./rpa/SavedEstimatesTab";
import { AIInputs, calculateAI, DEFAULT_AI_INPUTS } from "@/lib/ai-calculator";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/hooks/useSettings";
import { apiSaveEstimate, apiUpdateEstimate } from "@/lib/api";
import { exportAIToCSV } from "@/lib/export-utils";
import { exportAIViabilityPDF } from "@/lib/ai-viability-pdf";
import { CalcMemory, buildAISteps } from "@/components/rpa/CalcMemory";

interface Props {
  pendingEdit?: { inputs: AIInputs; id: string } | null;
  onEditLoaded?: () => void;
}

const AICalculatorForm = ({ pendingEdit, onEditLoaded }: Props) => {
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canWrite = isAdmin || can('calculadora', 'write');
  const { settings } = useSettings();

  const fillNum = (key: string, fallback: number): number | undefined => {
    const v = settings[key];
    if (v === undefined) return fallback;
    if (v === "__skip__" || v.trim() === "") return undefined;
    return Number(v);
  };

  const fillSel = (key: string, fallback: string): string | undefined => {
    const v = settings[key];
    if (v === undefined) return fallback;
    if (v === "__skip__") return undefined;
    return v;
  };

  const buildMock = (email: string): AIInputs => {
    const base: AIInputs = { ...DEFAULT_AI_INPUTS, responsavel: email };
    const overrides: Partial<AIInputs> = {};
    // IA-specific viability
    const erp = fillSel("fill_padraoERP",               "padrao");             if (erp !== undefined) overrides.padraoERP               = erp;
    const nr  = fillSel("fill_nivelRaciocinio",         "linear");             if (nr  !== undefined) overrides.nivelRaciocinio          = nr;
    const ep  = fillSel("fill_estabilidadeProcesso",    "nenhuma");            if (ep  !== undefined) overrides.estabilidadeProcesso     = ep;
    const es  = fillSel("fill_estabilidadeSistemas",    "nenhuma");            if (es  !== undefined) overrides.estabilidadeSistemas     = es;
    const aa  = fillSel("fill_autenticacaoAvancada",    "nao");                if (aa  !== undefined) overrides.autenticacaoAvancada     = aa;
    // Shared - entry/scan
    const ed  = fillSel("fill_entradaDados",            "digital_estruturado"); if (ed !== undefined) overrides.entradaDados             = ed;
    const des = fillSel("fill_dadosEscaneados",         "nao");                if (des !== undefined) overrides.dadosEscaneados          = des;
    // Shared - metrics
    const fr  = fillSel("fill_frequencia",              "mensal");             if (fr  !== undefined) overrides.frequencia               = fr;
    const vt  = fillNum("fill_volumeTransacoes",        0);                    if (vt  !== undefined) overrides.volumeTransacoes         = vt;
    const tt  = fillNum("fill_tempoMedioTransacao",     0);                    if (tt  !== undefined) overrides.tempoMedioTransacao      = tt;
    const qc  = fillNum("fill_qtdColaboradores",        0);                    if (qc  !== undefined) overrides.qtdColaboradores         = qc;
    const ct  = fillNum("fill_custoTotalMensal",        0);                    if (ct  !== undefined) overrides.custoTotalMensal         = ct;
    const me  = fillNum("fill_mediaErrosHumanos",       0);                    if (me  !== undefined) overrides.mediaErrosHumanos        = me;
    // Shared - complexity
    const mc  = fillNum("fill_mediaCasosIncompletos",   0);                    if (mc  !== undefined) overrides.mediaCasosIncompletos    = mc;
    // IA complexity
    const ac  = fillSel("fill_aprendizadoContinuo",    "nao");                if (ac  !== undefined) overrides.aprendizadoContinuo      = ac;
    const qe  = fillSel("fill_ai_qtdEtapas",           "1_50");               if (qe  !== undefined) overrides.qtdEtapas               = qe;
    const dd  = fillSel("fill_ai_dificuldadeDecisoes", "linear");              if (dd  !== undefined) overrides.dificuldadeDecisoes     = dd;
    const qa  = fillSel("fill_ai_qtdAplicacoes",       "1");                  if (qa  !== undefined) overrides.qtdAplicacoes            = qa;
    const ai  = fillSel("fill_apisIntegrados",         "0_2");                if (ai  !== undefined) overrides.apisIntegrados           = ai;
    const pne = fillSel("fill_percentualNaoEstruturado","0_10");               if (pne !== undefined) overrides.percentualNaoEstruturado = pne;
    // Shared - estimate
    const ch  = fillNum("fill_cargaHorariaDiaria",      8);                    if (ch  !== undefined) overrides.cargaHorariaDiaria      = ch;
    const md  = fillNum("fill_mediaDiasMes",            22);                   if (md  !== undefined) overrides.mediaDiasMes            = md;
    const pd  = fillNum("fill_percentualDigital",      100);                   if (pd  !== undefined) overrides.percentualDigital       = pd;
    const dc  = fillNum("fill_documentacao",            20);                   if (dc  !== undefined) overrides.documentacao            = dc;
    const hm  = fillNum("fill_homologacao",             20);                   if (hm  !== undefined) overrides.homologacao             = hm;
    const oa  = fillNum("fill_operacaoAssistida",       16);                   if (oa  !== undefined) overrides.operacaoAssistida       = oa;
    const ah  = fillNum("fill_acrescimoHoras",           0);                   if (ah  !== undefined) overrides.acrescimoHoras          = ah;
    const mp  = fillNum("fill_margemPercentual",        10);                   if (mp  !== undefined) overrides.margemPercentual        = mp;
    const ps  = fillNum("fill_percentualSustentacao",  4.5);                   if (ps  !== undefined) overrides.percentualSustentacao   = ps;
    const cr  = fillNum("fill_ai_custoMedioRPA",       0);                   if (cr  !== undefined) overrides.custoMedioRPA           = cr;
    return { ...base, ...overrides };
  };

  const blankInputs = (): AIInputs => ({ ...DEFAULT_AI_INPUTS, responsavel: (user?.email ?? "").toLowerCase() });
  const [inputs, setInputs] = useState<AIInputs>(blankInputs);
  const [activeTab, setActiveTab] = useState("info");
  const [savedKey, setSavedKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const results = calculateAI(inputs);

  const update = <K extends keyof AIInputs>(key: K, value: AIInputs[K]) =>
    setInputs((prev) => ({ ...prev, [key]: value }));

  const handleExport = () => {
    exportAIToCSV(inputs, results);
    toast.success("Exportado!", { description: "Arquivo CSV gerado com sucesso." });
  };

  const handleExportPDF = () => {
    exportAIViabilityPDF(inputs, results);
    toast.success("Exportado!", { description: "PDF gerado sem os valores de precificação." });
  };

  const validateAI = (): string[] => {
    const e: string[] = [];
    if (!inputs.cliente)          e.push("Cliente não preenchido");
    if (!inputs.area)             e.push("Área não preenchida");
    if (!inputs.nomeAgente)       e.push("Nome do Agente não preenchido");
    if (!inputs.responsavel)      e.push("Responsável não preenchido");
    if (!inputs.nivelRaciocinio)       e.push("Nível de Raciocínio não selecionado (Viabilidade)");
    if (!inputs.entradaDados)          e.push("Entrada de Dados não selecionada (Viabilidade)");
    if (!inputs.estabilidadeProcesso)  e.push("Estabilidade do Processo não selecionada (Viabilidade)");
    if (!inputs.estabilidadeSistemas)  e.push("Estabilidade dos Sistemas não selecionada (Viabilidade)");
    inputs.analiseTecnica?.scorecard?.forEach((item, i) => {
      if (item.nota != null && !item.justificativa?.trim()) {
        e.push(`Justificativa da nota do critério ${i + 1} é obrigatória (Análise Técnica)`);
      }
    });
    return e;
  };

  const handleSave = async () => {
    const errors = validateAI();
    if (errors.length > 0) {
      toast.error("Campos obrigatórios não preenchidos", { description: errors.join(" • ") });
      return;
    }
    if (saving) return;
    setSaving(true);
    const payload = { type: "ai", ...inputs };
    try {
      if (editingId) {
        await apiUpdateEstimate(editingId, payload);
        setEditingId(null);
        toast.success("Salvo!", { description: "Estimativa atualizada com sucesso." });
      } else {
        await apiSaveEstimate(payload);
        toast.success("Salvo!", { description: "Estimativa salva com sucesso." });
        setInputs(blankInputs());
        setActiveTab("info");
      }
      setSavedKey((k) => k + 1);
    } catch (err: any) {
      toast.error("Erro", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (savedInputs: any, estimateId: string) => {
    setInputs({ ...DEFAULT_AI_INPUTS, ...savedInputs });
    setEditingId(estimateId);
    setActiveTab("info");
    toast.success("Estimativa carregada", { description: "Edite os parâmetros. Ao salvar, o registro será sobrescrito." });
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
            <Button variant="outline" size="sm" onClick={() => { setInputs(buildMock(user?.email ?? "")); toast.success("Campos preenchidos", { description: "Os valores padrão foram aplicados. Revise antes de salvar." }); }} className="font-display text-xs border-dashed">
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
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="sm" onClick={handleExportPDF} className="font-display text-xs">
              <FileText className="w-3.5 h-3.5 mr-1.5" />
              Imprimir PDF
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-[220px] text-center text-xs">
            PDF de todas as abas para o cliente, sem Valor Recorrente, Custo de Implantação e Payback.
          </TooltipContent>
        </Tooltip>
        {canWrite && (
          <Button size="sm" onClick={handleSave} disabled={saving} className="font-display text-xs">
            {saving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
            {editingId ? "Salvar Alterações" : "Salvar Estimativa"}
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid grid-cols-9 w-full bg-muted/50">
          <TabsTrigger value="info" className="font-display text-xs">Informações</TabsTrigger>
          <TabsTrigger value="viability" className="font-display text-xs">Viabilidade</TabsTrigger>
          <TabsTrigger value="metrics" className="font-display text-xs">Métricas</TabsTrigger>
          <TabsTrigger value="complexity" className="font-display text-xs">Complexidade</TabsTrigger>
          <TabsTrigger value="estimate" className="font-display text-xs">Estimativa</TabsTrigger>
          <TabsTrigger value="analysis" className="font-display text-xs">Análise Técnica</TabsTrigger>
          <TabsTrigger value="memory" className="font-display text-xs">Memória</TabsTrigger>
          <TabsTrigger value="dashboard" className="font-display text-xs">Dashboard</TabsTrigger>
          <TabsTrigger value="saved" className="font-display text-xs">Salvos</TabsTrigger>
        </TabsList>

        <TabsContent value="info">
          <AIBasicInfoSection inputs={inputs} update={update} />
        </TabsContent>
        <TabsContent value="viability">
          <AIViabilitySection inputs={inputs} update={update} results={results} />
        </TabsContent>
        <TabsContent value="metrics">
          <AIMetricsSection inputs={inputs} update={update} results={results} />
        </TabsContent>
        <TabsContent value="complexity">
          <AIComplexitySection inputs={inputs} update={update} results={results} />
        </TabsContent>
        <TabsContent value="estimate">
          <AIEstimatePanel inputs={inputs} update={update} results={results} />
        </TabsContent>
        <TabsContent value="analysis">
          <AITechnicalAnalysisSection inputs={inputs} update={update} />
        </TabsContent>
        <TabsContent value="memory">
          <CalcMemory groups={buildAISteps(inputs, results)} standalone />
        </TabsContent>
        <TabsContent value="dashboard">
          <AIDashboard inputs={inputs} results={results} />
        </TabsContent>
        <TabsContent value="saved">
          <SavedEstimatesTab key={savedKey} onEdit={handleEdit} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AICalculatorForm;
