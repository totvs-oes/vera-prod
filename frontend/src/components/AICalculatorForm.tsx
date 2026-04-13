import { useState } from "react";
import { Download, Save, FlaskConical, PlusCircle, Loader2 } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import AIBasicInfoSection from "./ai/AIBasicInfoSection";
import AIViabilitySection from "./ai/AIViabilitySection";
import AIMetricsSection from "./ai/AIMetricsSection";
import AIComplexitySection from "./ai/AIComplexitySection";
import AIEstimatePanel from "./ai/AIEstimatePanel";
import AIDashboard from "./ai/AIDashboard";
import SavedEstimatesTab from "./rpa/SavedEstimatesTab";
import { AIInputs, calculateAI, DEFAULT_AI_INPUTS } from "@/lib/ai-calculator";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/hooks/useSettings";
import { apiSaveEstimate, apiUpdateEstimate } from "@/lib/api";
import { exportAIToCSV } from "@/lib/export-utils";

const AICalculatorForm = () => {
  const { user } = useAuth();
  const { settings } = useSettings();

  const n = (key: string, fallback: number) => Number(settings[key] ?? fallback);

  const buildMock = (email: string): AIInputs => ({
    ...DEFAULT_AI_INPUTS,
    responsavel: email,
    padraoERP: "padrao",
    entradaDados: "digital_estruturado",
    autenticacaoAvancada: "nao",
    cargaHorariaDiaria: n("fill_cargaHorariaDiaria", 8),
    mediaDiasMes: n("fill_mediaDiasMes", 22),
    percentualDigital: n("fill_percentualDigital", 100),
    dadosEscaneados: "nao",
    percentualNaoEstruturado: "0_10",
    documentacao: n("fill_documentacao", 20),
    homologacao: n("fill_homologacao", 20),
    operacaoAssistida: n("fill_operacaoAssistida", 16),
    acrescimoHoras: n("fill_acrescimoHoras", 0),
    margemPercentual: n("fill_margemPercentual", 10),
    percentualSustentacao: n("fill_percentualSustentacao", 4.5),
  });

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
    toast({ title: "Exportado!", description: "Arquivo CSV gerado com sucesso." });
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    const payload = { type: "ai", ...inputs };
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
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (savedInputs: any, estimateId: string) => {
    setInputs({ ...DEFAULT_AI_INPUTS, ...savedInputs });
    setEditingId(estimateId);
    setActiveTab("info");
    toast({ title: "Estimativa carregada", description: "Edite os parâmetros. Ao salvar, o registro será sobrescrito." });
  };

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
            <Button variant="outline" size="sm" onClick={() => setInputs(buildMock(user?.email ?? ""))} className="font-display text-xs text-muted-foreground border-dashed">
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
