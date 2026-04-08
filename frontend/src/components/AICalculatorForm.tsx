import { useState } from "react";
import { Download, Save, FlaskConical, PlusCircle } from "lucide-react";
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
import { apiSaveEstimate, apiUpdateEstimate } from "@/lib/api";

const AI_MOCK: AIInputs = {
  cliente: "TOTVS",
  area: "Jurídico",
  responsavel: "Davi Moya",
  nomeAgente: "Agente de Análise Contratual",
  sistemasUtilizados: "SharePoint, Fluig, GPT-4",
  passoAPasso: "1. Receber contrato em PDF\n2. Extrair cláusulas\n3. Comparar com checklist\n4. Gerar relatório de riscos",
  padraoERP: "sim",
  linkEspecificacao: "https://docs.exemplo.com/ai-spec",
  nivelRaciocinio: "moderado",
  entradaDados: "digital",
  estabilidadeProcesso: "estavel",
  estabilidadeSistemas: "estavel",
  autenticacaoAvancada: "nao",
  frequencia: "diario",
  volumeTransacoes: 50,
  tempoMedioTransacao: 15,
  qtdColaboradores: 3,
  custoTotalMensal: 30000,
  mediaErrosHumanos: 8,
  cargaHorariaDiaria: 8,
  mediaDiasMes: 22,
  aprendizadoContinuo: "feedback",
  qtdEtapas: "1_50",
  dificuldadeDecisoes: "complexas",
  mediaCasosIncompletos: 5,
  qtdAplicacoes: "2_3",
  apisIntegrados: "0_2",
  percentualDigital: 80,
  dadosEscaneados: "sim",
  percentualNaoEstruturado: "31_50",
  documentacao: 8,
  homologacao: 16,
  operacaoAssistida: 8,
  acrescimoHoras: 0,
  margemPercentual: 15,
  percentualSustentacao: 5,
  custoMedioRPA: 200,
  comentarios: "Dados de teste gerados automaticamente.",
};

const AICalculatorForm = () => {
  const { user } = useAuth();
  const [inputs, setInputs] = useState<AIInputs>(DEFAULT_AI_INPUTS);
  const [activeTab, setActiveTab] = useState("info");
  const [savedKey, setSavedKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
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

  const handleSave = async () => {
    const payload = { type: "ai", ...inputs };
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
          onClick={() => { setInputs(DEFAULT_AI_INPUTS); setEditingId(null); setActiveTab("info"); }}
          className="font-display text-xs"
        >
          <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
          Nova Estimativa
        </Button>
        {user?.role === "admin" && (
          <Button variant="outline" size="sm" onClick={() => setInputs(AI_MOCK)} className="font-display text-xs text-muted-foreground border-dashed">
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
