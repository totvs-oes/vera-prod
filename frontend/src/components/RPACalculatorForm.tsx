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
import BasicInfoSection from "./rpa/BasicInfoSection";
import ViabilitySection from "./rpa/ViabilitySection";
import MetricsSection from "./rpa/MetricsSection";
import ComplexitySection from "./rpa/ComplexitySection";
import EstimatePanel from "./rpa/EstimatePanel";
import ExecutiveDashboard from "./rpa/ExecutiveDashboard";
import SavedEstimatesTab, { saveEstimate, findDuplicate } from "./rpa/SavedEstimatesTab";
import { RPAInputs, calculateRPA, DEFAULT_RPA_INPUTS } from "@/lib/rpa-calculator";
import { exportToCSV } from "@/lib/export-utils";

const RPACalculatorForm = () => {
  const [inputs, setInputs] = useState<RPAInputs>(DEFAULT_RPA_INPUTS);
  const [activeTab, setActiveTab] = useState("info");
  const [savedKey, setSavedKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [overwriteDialogOpen, setOverwriteDialogOpen] = useState(false);
  const [pendingOverwriteId, setPendingOverwriteId] = useState<string | null>(null);
  const results = calculateRPA(inputs);

  const update = <K extends keyof RPAInputs>(key: K, value: RPAInputs[K]) =>
    setInputs((prev) => ({ ...prev, [key]: value }));

  const handleExport = () => {
    exportToCSV(inputs, results);
    toast({ title: "Exportado!", description: "Arquivo CSV gerado com sucesso." });
  };

  const handleSave = () => {
    // If editing, overwrite directly
    if (editingId) {
      saveEstimate(inputs, editingId);
      setSavedKey((k) => k + 1);
      setEditingId(null);
      toast({ title: "Salvo!", description: "Estimativa atualizada com sucesso." });
      return;
    }

    // Check for duplicate (same nome + cliente)
    const duplicate = findDuplicate(inputs);
    if (duplicate) {
      setPendingOverwriteId(duplicate.id);
      setOverwriteDialogOpen(true);
      return;
    }

    saveEstimate(inputs);
    setSavedKey((k) => k + 1);
    toast({ title: "Salvo!", description: "Estimativa salva com sucesso." });
  };

  const handleOverwriteConfirm = () => {
    if (pendingOverwriteId) {
      saveEstimate(inputs, pendingOverwriteId);
    }
    setSavedKey((k) => k + 1);
    setPendingOverwriteId(null);
    setOverwriteDialogOpen(false);
    toast({ title: "Salvo!", description: "Estimativa sobrescrita com sucesso." });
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

      {/* Overwrite confirmation dialog */}
      <AlertDialog open={overwriteDialogOpen} onOpenChange={setOverwriteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display">Estimativa duplicada</AlertDialogTitle>
            <AlertDialogDescription>
              Já existe uma estimativa salva com o mesmo nome de robô e cliente. Deseja sobrescrever a estimativa existente?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleOverwriteCancel}>
              Salvar como nova
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleOverwriteConfirm}>
              Sobrescrever
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default RPACalculatorForm;
