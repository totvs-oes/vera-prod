import { useState } from "react";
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

const RPACalculatorForm = () => {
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
    const s = fillSel("fill_entradaDados",      "digital_estruturado"); if (s !== undefined) overrides.entradaDados      = s;
    const c = fillSel("fill_captcha",           "nao");                  if (c !== undefined) overrides.captcha           = c;
    const d = fillSel("fill_dadosEscaneados",   "nao");                  if (d !== undefined) overrides.dadosEscaneados   = d;
    const ch = fillNum("fill_cargaHorariaDiaria",  8);   if (ch !== undefined) overrides.cargaHorariaDiaria  = ch;
    const md = fillNum("fill_mediaDiasMes",        22);  if (md !== undefined) overrides.mediaDiasMes         = md;
    const pd = fillNum("fill_percentualDigital",  100);  if (pd !== undefined) overrides.percentualDigital    = pd;
    const dc = fillNum("fill_documentacao",        20);  if (dc !== undefined) overrides.documentacao         = dc;
    const hm = fillNum("fill_homologacao",         20);  if (hm !== undefined) overrides.homologacao          = hm;
    const oa = fillNum("fill_operacaoAssistida",   16);  if (oa !== undefined) overrides.operacaoAssistida    = oa;
    const ah = fillNum("fill_acrescimoHoras",       0);  if (ah !== undefined) overrides.acrescimoHoras       = ah;
    const mp = fillNum("fill_margemPercentual",    10);  if (mp !== undefined) overrides.margemPercentual     = mp;
    const ps = fillNum("fill_percentualSustentacao",4.5);if (ps !== undefined) overrides.percentualSustentacao= ps;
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

  const handleSave = async () => {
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
