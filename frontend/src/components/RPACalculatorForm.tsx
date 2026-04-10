import { useState } from "react";
import { Download, Save, FlaskConical, PlusCircle } from "lucide-react";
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
import { apiSaveEstimate, apiUpdateEstimate } from "@/lib/api";

const buildMock = (email: string): RPAInputs => ({
  ...DEFAULT_RPA_INPUTS,
  responsavel: email,
  entradaDados: "digital_estruturado",
  captcha: "nao",
  cargaHorariaDiaria: 8,
  mediaDiasMes: 22,
  percentualDigital: 100,
  dadosEscaneados: "nao",
  documentacao: 20,
  homologacao: 20,
  operacaoAssistida: 16,
  acrescimoHoras: 0,
  margemPercentual: 10,
  percentualSustentacao: 4.5,
});

const RPACalculatorForm = () => {
  const { user } = useAuth();
  const blankInputs = (): RPAInputs => ({ ...DEFAULT_RPA_INPUTS, responsavel: user?.email ?? "" });
  const [inputs, setInputs] = useState<RPAInputs>(blankInputs);
  const [activeTab, setActiveTab] = useState("info");
  const [savedKey, setSavedKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const results = calculateRPA(inputs);

  const update = <K extends keyof RPAInputs>(key: K, value: RPAInputs[K]) =>
    setInputs((prev) => ({ ...prev, [key]: value }));

  const handleExport = () => {
    exportToCSV(inputs, results);
    toast({ title: "Exportado!", description: "Arquivo CSV gerado com sucesso." });
  };

  const handleSave = async () => {
    const payload = { type: "rpa", ...inputs };
    try {
      if (editingId) {
        await apiUpdateEstimate(editingId, payload);
        setEditingId(null);
        toast({ title: "Salvo!", description: "Estimativa atualizada com sucesso." });
      } else {
        await apiSaveEstimate(payload);
        toast({ title: "Salvo!", description: "Estimativa salva com sucesso." });
      }
      setSavedKey((k) => k + 1);
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    }
  };

  const handleOverwriteCancel = () => {
    // Save as new
    saveEstimate(inputs);
    setSavedKey((k) => k + 1);
    setPendingOverwriteId(null);
    setOverwriteDialogOpen(false);
    toast({ title: "Salvo!", description: "Nova estimativa salva com sucesso." });
  };

  const handleEdit = (savedInputs: RPAInputs, estimateId: string) => {
    setInputs(savedInputs);
    setEditingId(estimateId);
    setActiveTab("info");
    toast({ title: "Estimativa carregada", description: "Edite os parâmetros. Ao salvar, o registro será sobrescrito." });
  };

  return (
    <div className="space-y-4">
      {/* Action buttons */}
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
        <Button size="sm" onClick={handleSave} className="font-display text-xs">
          <Save className="w-3.5 h-3.5 mr-1.5" />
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
