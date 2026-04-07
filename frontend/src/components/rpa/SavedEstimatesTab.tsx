import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Save, Pencil, Trash2, Calendar, Building2, Bot, Filter, User, FolderOpen, BrainCircuit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RPAInputs, RPAResults, calculateRPA, AREA_OPTIONS } from "@/lib/rpa-calculator";
import { AIInputs, calculateAI } from "@/lib/ai-calculator";

export interface SavedEstimate {
  id: string;
  inputs: any; // RPAInputs | AIInputs with _type field
  savedAt: string;
}

const STORAGE_KEY = "rpa_saved_estimates";

export function loadEstimates(): SavedEstimate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistEstimates(estimates: SavedEstimate[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(estimates));
}

function getEstimateType(est: SavedEstimate): "rpa" | "ai" {
  return est.inputs._type === "ai" ? "ai" : "rpa";
}

function getEstimateName(est: SavedEstimate): string {
  const type = getEstimateType(est);
  return type === "ai" ? (est.inputs.nomeAgente || est.inputs.nomeAutomacao || "Sem nome") : (est.inputs.nomeAutomacao || "Sem nome");
}

export function findDuplicate(inputs: any, excludeId?: string): SavedEstimate | undefined {
  const estimates = loadEstimates();
  const name = inputs.nomeAgente || inputs.nomeAutomacao || "";
  return estimates.find(
    (e) =>
      e.id !== excludeId &&
      (getEstimateName(e)).trim().toLowerCase() === name.trim().toLowerCase() &&
      e.inputs.cliente.trim().toLowerCase() === inputs.cliente.trim().toLowerCase()
  );
}

export function saveEstimate(inputs: any, overwriteId?: string): SavedEstimate {
  let estimates = loadEstimates();

  if (overwriteId) {
    estimates = estimates.map((e) =>
      e.id === overwriteId
        ? { ...e, inputs: { ...inputs }, savedAt: new Date().toISOString() }
        : e
    );
    persistEstimates(estimates);
    return estimates.find((e) => e.id === overwriteId)!;
  }

  const entry: SavedEstimate = {
    id: crypto.randomUUID(),
    inputs: { ...inputs },
    savedAt: new Date().toISOString(),
  };
  estimates.unshift(entry);
  persistEstimates(estimates);
  return entry;
}

export function deleteEstimate(id: string) {
  const estimates = loadEstimates().filter((e) => e.id !== id);
  persistEstimates(estimates);
}

interface Props {
  onEdit: (inputs: any, estimateId: string) => void;
}

const SavedEstimatesTab = ({ onEdit }: Props) => {
  const [estimates, setEstimates] = useState<SavedEstimate[]>([]);
  const [filterCliente, setFilterCliente] = useState("");
  const [filterArea, setFilterArea] = useState("");
  const [filterResponsavel, setFilterResponsavel] = useState("");
  const [filterTecnologia, setFilterTecnologia] = useState("");

  useEffect(() => {
    setEstimates(loadEstimates());
  }, []);

  const handleDelete = (id: string) => {
    deleteEstimate(id);
    setEstimates(loadEstimates());
  };

  const filtered = useMemo(() => {
    return estimates.filter((est) => {
      const matchCliente = !filterCliente || est.inputs.cliente === filterCliente;
      const matchArea = !filterArea || est.inputs.area === filterArea;
      const matchResp = !filterResponsavel || (est.inputs.responsavel || "") === filterResponsavel;
      const matchTecnologia = !filterTecnologia || getEstimateType(est) === filterTecnologia;
      return matchCliente && matchArea && matchResp && matchTecnologia;
    });
  }, [estimates, filterCliente, filterArea, filterResponsavel, filterTecnologia]);

  const clienteOptions = useMemo(() => {
    const unique = new Set(estimates.map((e) => e.inputs.cliente).filter(Boolean));
    return Array.from(unique).sort();
  }, [estimates]);

  const responsavelOptions = useMemo(() => {
    const unique = new Set(estimates.map((e) => e.inputs.responsavel || "").filter(Boolean));
    return Array.from(unique).sort();
  }, [estimates]);

  const areaOptionsFiltered = useMemo(() => {
    const savedAreas = new Set(estimates.map((e) => e.inputs.area).filter(Boolean));
    return AREA_OPTIONS.filter((a) => savedAreas.has(a));
  }, [estimates]);

  const hasFilters = filterCliente || filterArea || filterResponsavel || filterTecnologia;

  return (
    <div className="space-y-4">
      <div className="glass-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <span className="text-xs font-display font-semibold uppercase tracking-widest text-muted-foreground">Filtros</span>
          {hasFilters && (
            <Button variant="ghost" size="sm" className="text-xs h-6 ml-auto" onClick={() => { setFilterCliente(""); setFilterArea(""); setFilterResponsavel(""); setFilterTecnologia(""); }}>
              Limpar
            </Button>
          )}
        </div>
        <div className="grid sm:grid-cols-4 gap-3">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <Select value={filterTecnologia} onValueChange={(v) => setFilterTecnologia(v === "__all__" ? "" : v)}>
              <SelectTrigger className="bg-muted border-border h-8 text-xs">
                <SelectValue placeholder="Tecnologia" />
              </SelectTrigger>
              <SelectContent className="z-50 bg-popover">
                <SelectItem value="__all__">Todas</SelectItem>
                <SelectItem value="rpa">RPA</SelectItem>
                <SelectItem value="ai">LYNN - IA</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Building2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <Select value={filterCliente} onValueChange={(v) => setFilterCliente(v === "__all__" ? "" : v)}>
              <SelectTrigger className="bg-muted border-border h-8 text-xs">
                <SelectValue placeholder="Cliente" />
              </SelectTrigger>
              <SelectContent className="z-50 bg-popover">
                <SelectItem value="__all__">Todos</SelectItem>
                {clienteOptions.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <FolderOpen className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <Select value={filterArea} onValueChange={(v) => setFilterArea(v === "__all__" ? "" : v)}>
              <SelectTrigger className="bg-muted border-border h-8 text-xs">
                <SelectValue placeholder="Área" />
              </SelectTrigger>
              <SelectContent className="z-50 bg-popover max-h-60">
                <SelectItem value="__all__">Todas</SelectItem>
                {areaOptionsFiltered.map((a) => (
                  <SelectItem key={a} value={a}>{a}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <Select value={filterResponsavel} onValueChange={(v) => setFilterResponsavel(v === "__all__" ? "" : v)}>
              <SelectTrigger className="bg-muted border-border h-8 text-xs">
                <SelectValue placeholder="Responsável" />
              </SelectTrigger>
              <SelectContent className="z-50 bg-popover">
                <SelectItem value="__all__">Todos</SelectItem>
                {responsavelOptions.map((r) => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {estimates.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Save className="w-10 h-10 text-muted-foreground mx-auto mb-4 opacity-40" />
          <p className="text-muted-foreground font-display text-sm">Nenhuma estimativa salva ainda.</p>
          <p className="text-xs text-muted-foreground mt-1">Use o botão "Salvar Estimativa" para guardar seus assessments.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Filter className="w-10 h-10 text-muted-foreground mx-auto mb-4 opacity-40" />
          <p className="text-muted-foreground font-display text-sm">Nenhuma estimativa encontrada com os filtros aplicados.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence>
            {filtered.map((est) => {
              const type = getEstimateType(est);
              const isAI = type === "ai";
              const res = isAI ? calculateAI(est.inputs as AIInputs) : calculateRPA(est.inputs as RPAInputs);
              const name = getEstimateName(est);

              return (
                <motion.div key={est.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }} className="glass-card p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isAI ? <BrainCircuit className="w-4 h-4 text-accent shrink-0" /> : <Bot className="w-4 h-4 text-primary shrink-0" />}
                        <h3 className="font-display font-semibold text-sm text-foreground truncate">{name}</h3>
                        <Badge variant="secondary" className="text-xs font-display">{isAI ? "LYNN - IA" : "RPA"}</Badge>
                        <Badge variant={res.viabilidade === "Viável" ? "default" : "destructive"} className="text-xs font-display">{res.viabilidade || "—"}</Badge>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                        <span className="flex items-center gap-1"><Building2 className="w-3 h-3" />{est.inputs.cliente || "—"}</span>
                        <span className="flex items-center gap-1"><FolderOpen className="w-3 h-3" />{est.inputs.area || "—"}</span>
                        <span className="flex items-center gap-1"><User className="w-3 h-3" />{est.inputs.responsavel || "—"}</span>
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(est.savedAt).toLocaleDateString("pt-BR")}</span>
                      </div>
                      <div className="flex gap-4 text-xs text-muted-foreground mt-1 flex-wrap">
                        <span>Horas: <span className="text-foreground font-semibold">{typeof res.propostaHoras === "number" ? `${res.propostaHoras.toFixed(0)}h` : res.propostaHoras}</span></span>
                        <span>Payback: <span className="text-foreground font-semibold">{res.paybackEstimado.toFixed(1)} meses</span></span>
                        <span>ROI Anual: <span className="text-foreground font-semibold">R$ {res.beneficiosAnuais.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span></span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button variant="outline" size="sm" onClick={() => onEdit(est.inputs, est.id)} className="font-display text-xs">
                        <Pencil className="w-3.5 h-3.5 mr-1" />Editar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(est.id)} className="text-destructive hover:text-destructive">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};

export default SavedEstimatesTab;
