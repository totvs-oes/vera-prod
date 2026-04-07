import { useState } from "react";
import { Download, Save } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import AIBasicInfoSection from "./ai/AIBasicInfoSection";
import AIViabilitySection from "./ai/AIViabilitySection";
import AIMetricsSection from "./ai/AIMetricsSection";
import AIComplexitySection from "./ai/AIComplexitySection";
import AIEstimatePanel from "./ai/AIEstimatePanel";
import AIDashboard from "./ai/AIDashboard";
import SavedEstimatesTab, { saveEstimate, findDuplicate } from "./rpa/SavedEstimatesTab";
import { AIInputs, calculateAI, DEFAULT_AI_INPUTS } from "@/lib/ai-calculator";

const AICalculatorForm = () => {
  const [inputs, setInputs] = useState<AIInputs>(DEFAULT_AI_INPUTS);
  const [activeTab, setActiveTab] = useState("info");
  const [savedKey, setSavedKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [overwriteDialogOpen, setOverwriteDialogOpen] = useState(false);
  const [pendingOverwriteId, setPendingOverwriteId] = useState<string | null>(null);
  const results = calculateAI(inputs);

  const update = <K extends keyof AIInputs>(key: K, value: AIInputs[K]) =>
    setInputs((prev) => ({ ...prev, [key]: value }));

  const handleExport = () => {
    // Simple CSV export for AI
    const rows: string[][] = [
      ["PARÂMETRO", "VALOR"],
      ["Tipo", "LYNN - Inteligência Artificial"],
      ["Cliente", inputs.cliente],
      ["Área", inputs.area],
      ["Responsável", inputs.responsavel],
      ["Nome do Agente", inputs.nomeAgente],
      ["Viabilidade", results.viabilidade],
      ["% Automação", `${(results.percentualAutomacao * 100).toFixed(2)}%`],
      ["% Esforço", `${(results.percentualEsforco * 100).toFixed(2)}%`],
      ["Esforço", results.esforco],
      ["Proposta de Horas", String(typeof results.propostaHoras === "number" ? results.propostaHoras.toFixed(2) : results.propostaHoras)],
      ["Retorno Mensal", `R$ ${results.beneficiosMensais.toFixed(2)}`],
      ["Retorno Anual", `R$ ${results.beneficiosAnuais.toFixed(2)}`],
      ["Payback", `${results.paybackEstimado.toFixed(2)} meses`],
    ];
    const csvContent = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(";")).join("\n");
    const BOM = "\uFEFF";
    const blob = new Blob([BOM + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `DTA_AI_${inputs.nomeAgente || "Assessment"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "Exportado!", description: "Arquivo CSV gerado com sucesso." });
  };

  const handleSave = () => {
    // Convert AI inputs to a saveable format
    const saveData = {
      _type: "ai" as const,
      ...inputs,
      // Map to common fields for SavedEstimatesTab compatibility
      nomeAutomacao: inputs.nomeAgente,
    };

    if (editingId) {
      saveEstimate(saveData as any, editingId);
      setSavedKey((k) => k + 1);
      setEditingId(null);
      toast({ title: "Salvo!", description: "Estimativa atualizada com sucesso." });
      return;
    }

    const duplicate = findDuplicate({ ...saveData, nomeAutomacao: inputs.nomeAgente } as any);
    if (duplicate) {
      setPendingOverwriteId(duplicate.id);
      setOverwriteDialogOpen(true);
      return;
    }

    saveEstimate(saveData as any);
    setSavedKey((k) => k + 1);
    toast({ title: "Salvo!", description: "Estimativa salva com sucesso." });
  };

  const handleOverwriteConfirm = () => {
    if (pendingOverwriteId) {
      saveEstimate({ _type: "ai", ...inputs, nomeAutomacao: inputs.nomeAgente } as any, pendingOverwriteId);
    }
    setSavedKey((k) => k + 1);
    setPendingOverwriteId(null);
    setOverwriteDialogOpen(false);
    toast({ title: "Salvo!", description: "Estimativa sobrescrita com sucesso." });
  };

  const handleOverwriteCancel = () => {
    saveEstimate({ _type: "ai", ...inputs, nomeAutomacao: inputs.nomeAgente } as any);
    setSavedKey((k) => k + 1);
    setPendingOverwriteId(null);
    setOverwriteDialogOpen(false);
    toast({ title: "Salvo!", description: "Nova estimativa salva com sucesso." });
  };

  const handleEdit = (savedInputs: any, estimateId: string) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { _type, nomeAutomacao, ...rest } = savedInputs;
    setInputs({ ...DEFAULT_AI_INPUTS, ...rest, nomeAgente: savedInputs.nomeAgente || nomeAutomacao });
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

      <AlertDialog open={overwriteDialogOpen} onOpenChange={setOverwriteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display">Estimativa duplicada</AlertDialogTitle>
            <AlertDialogDescription>
              Já existe uma estimativa salva com o mesmo nome e cliente. Deseja sobrescrever?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleOverwriteCancel}>Salvar como nova</AlertDialogCancel>
            <AlertDialogAction onClick={handleOverwriteConfirm}>Sobrescrever</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AICalculatorForm;
