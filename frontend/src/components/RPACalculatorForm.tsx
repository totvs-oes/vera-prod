import { useState } from "react";
import { Download, Save, FlaskConical, PlusCircle } from "lucide-react";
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

const RPA_MOCK: RPAInputs = {
  cliente: "TOTVS",
  area: "Financeiro",
  responsavel: "Davi Moya",
  nomeAutomacao: "Conciliação Bancária Automática",
  passoAPasso: "1. Acessar sistema bancário\n2. Baixar extrato\n3. Comparar com ERP\n4. Lançar diferenças",
  sistemasUtilizados: "SAP, Internet Banking Itaú",
  linkEspecificacao: "https://docs.exemplo.com/spec",
  decisaoRegras: "sim",
  entradaDados: "digital",
  mudancaProcesso: "nao",
  mudancaSistema: "nao",
  captcha: "nao",
  frequencia: "diario",
  volumeTransacoes: 500,
  tempoMedioTransacao: 3,
  qtdColaboradores: 4,
  custoTotalMensal: 25000,
  cargaHorariaDiaria: 8,
  mediaDiasMes: 22,
  mediaErrosHumanos: 5,
  picosProcesso: "regular",
  qtdEtapas: "1_50",
  dificuldadeDecisoes: "simples",
  mediaCasosIncompletos: 2,
  qtdAplicacoes: "2_3",
  citrixVDI: "nao",
  tiposAcoes: ["leitura", "escrita"],
  percentualDigital: 90,
  dadosEscaneados: "nao",
  percentualEstruturado: "80_mais",
  documentacao: 8,
  homologacao: 16,
  operacaoAssistida: 8,
  acrescimoHoras: 0,
  margemPercentual: 15,
  percentualSustentacao: 5,
  custoMedioRPA: 200,
  comentarios: "Dados de teste gerados automaticamente.",
};

const RPACalculatorForm = () => {
  const { user } = useAuth();
  const [inputs, setInputs] = useState<RPAInputs>(DEFAULT_RPA_INPUTS);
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
          onClick={() => { setInputs(DEFAULT_RPA_INPUTS); setEditingId(null); setActiveTab("info"); }}
          className="font-display text-xs"
        >
          <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
          Nova Estimativa
        </Button>
        {user?.role === "admin" && (
          <Button variant="outline" size="sm" onClick={() => setInputs(RPA_MOCK)} className="font-display text-xs text-muted-foreground border-dashed">
            <FlaskConical className="w-3.5 h-3.5 mr-1.5" />
            Preencher Teste
          </Button>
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

    </div>
  );
};

export default RPACalculatorForm;
