import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Bot, BrainCircuit, Code2, BookOpen } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import RPACalculatorForm from "@/components/RPACalculatorForm";
import AICalculatorForm from "@/components/AICalculatorForm";
import SavedEstimatesTab from "@/components/rpa/SavedEstimatesTab";
import AppLayout from "@/components/AppLayout";
import { DEFAULT_RPA_INPUTS } from "@/lib/rpa-calculator";
import { DEFAULT_AI_INPUTS } from "@/lib/ai-calculator";
import { useAuth } from "@/context/AuthContext";

type PendingEdit = { inputs: any; id: string } | null;

const Index = () => {
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canWrite = isAdmin || can('calculadora', 'write');
  const location = useLocation();
  const [mainTab, setMainTab] = useState<string>("calc");
  const [automationType, setAutomationType] = useState<string>("");
  const [pendingRPAEdit, setPendingRPAEdit] = useState<PendingEdit>(null);
  const [pendingAIEdit, setPendingAIEdit] = useState<PendingEdit>(null);
  const [savedFilterCliente, setSavedFilterCliente] = useState<string>("");

  // Handle pre-fill from pipeline navigation
  useEffect(() => {
    const state = location.state as any;

    // Navigate to "Salvos" with client filter pre-applied
    if (state?.filterCliente) {
      setSavedFilterCliente(state.filterCliente);
      setMainTab("saved");
      window.history.replaceState({}, "");
      return;
    }

    const prefill = state?.prefillClient;
    if (!prefill) return;
    const { name, technology } = prefill;
    const responsavel = (user?.email ?? "").toLowerCase();
    if (technology === "IA") {
      setAutomationType("ai");
      setPendingAIEdit({
        inputs: { ...DEFAULT_AI_INPUTS, cliente: name, responsavel },
        id: "",
      });
    } else {
      setAutomationType("rpa");
      setPendingRPAEdit({
        inputs: { ...DEFAULT_RPA_INPUTS, cliente: name, responsavel },
        id: "",
      });
    }
    setMainTab("calc");
    // Clear the state so re-renders don't re-apply
    window.history.replaceState({}, "");
  }, [location.state]);

  const handleEditFromSaved = (inputs: any, id: string) => {
    if (inputs._type === "ai") {
      setPendingAIEdit({ inputs, id });
      setAutomationType("ai");
    } else {
      setPendingRPAEdit({ inputs, id });
      setAutomationType("rpa");
    }
    setMainTab("calc");
  };

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto w-full px-4 py-12 space-y-10">
        <header className="space-y-3 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/30 bg-primary/5 text-primary text-xs font-display tracking-wider uppercase">
            <Bot className="w-3.5 h-3.5" />
            Dimensionamento de Esforço
          </div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-foreground glow-text">
            Calculadora de Viabilidade
          </h1>
          <p className="text-muted-foreground max-w-lg mx-auto text-sm">
            Avalie a viabilidade, complexidade e ROI da automação de processos.
          </p>
        </header>

        <Tabs value={mainTab} onValueChange={setMainTab} className="space-y-6">
          <TabsList className="mx-auto flex w-fit">
            <TabsTrigger value="calc" className="font-display text-xs gap-1.5">
              <BrainCircuit className="w-3.5 h-3.5" />
              Calculadora
            </TabsTrigger>
            <TabsTrigger value="saved" className="font-display text-xs gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Salvos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="calc" className="space-y-10">
            {/* Automation type selector */}
            <div className="max-w-md mx-auto">
              <div className="glass-card p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <BrainCircuit className="w-4 h-4 text-primary" />
                  <h3 className="font-display text-sm font-semibold tracking-wide uppercase text-foreground/80">
                    Tipo de Automação
                  </h3>
                </div>
                <Select value={automationType} onValueChange={setAutomationType} disabled={!canWrite}>
                  <SelectTrigger className="bg-muted border-border">
                    <SelectValue placeholder="Selecione o tipo de automação..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rpa">
                      <span className="flex items-center gap-2">
                        <Bot className="w-4 h-4" />
                        RPA
                      </span>
                    </SelectItem>
                    <SelectItem value="ai">
                      <span className="flex items-center gap-2">
                        <BrainCircuit className="w-4 h-4" />
                        LYNN - Inteligência Artificial
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {automationType === "rpa" && (
              <RPACalculatorForm
                pendingEdit={pendingRPAEdit}
                onEditLoaded={() => setPendingRPAEdit(null)}
              />
            )}
            {automationType === "ai" && (
              <AICalculatorForm
                pendingEdit={pendingAIEdit}
                onEditLoaded={() => setPendingAIEdit(null)}
              />
            )}

            {!automationType && (
              <div className="text-center py-12">
                <p className="text-muted-foreground text-sm font-display">
                  Selecione o tipo de automação para começar.
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="saved">
            <SavedEstimatesTab onEdit={handleEditFromSaved} initialCliente={savedFilterCliente} />
          </TabsContent>
        </Tabs>

        <footer className="text-center text-xs text-muted-foreground font-display pt-8 flex items-center justify-center gap-1.5">
          <Code2 className="w-3 h-3" />
          Assessment baseado em metodologia de mensuração de esforço
        </footer>
      </div>
    </AppLayout>
  );
};

export default Index;
