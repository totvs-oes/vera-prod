import { useState, useEffect, useMemo } from "react";
import {
  Bot, BrainCircuit, Code2, Building2, Filter, User, FolderOpen,
  Plus, Pencil, Trash2, Calendar, ChevronsUpDown, Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import AppLayout from "@/components/AppLayout";
import { EstimateFormSheet } from "@/components/EstimateFormSheet";
import { RPAInputs, RPAResults, calculateRPA, AREA_OPTIONS } from "@/lib/rpa-calculator";
import { AIInputs, calculateAI } from "@/lib/ai-calculator";
import { apiGetEstimates, apiDeleteEstimate } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

// ── helpers ────────────────────────────────────────────────────────────────────

function dbRowToInputs(row: any): any {
  const isAI = row.type === "ai";
  const base = {
    _type: row.type,
    cliente: row.cliente ?? "",
    area: row.area ?? "",
    responsavel: row.responsavel ?? "",
    sistemasUtilizados: row.sistemas_utilizados ?? "",
    passoAPasso: row.passo_a_passo ?? "",
    linkEspecificacao: row.link_especificacao ?? "",
    entradaDados: row.entrada_dados ?? "",
    frequencia: row.frequencia ?? "",
    volumeTransacoes: Number(row.volume_transacoes ?? 0),
    tempoMedioTransacao: Number(row.tempo_medio_transacao ?? 0),
    qtdColaboradores: Number(row.qtd_colaboradores ?? 0),
    custoTotalMensal: Number(row.custo_total_mensal ?? 0),
    cargaHorariaDiaria: Number(row.carga_horaria_diaria ?? 0),
    mediaDiasMes: Number(row.media_dias_mes ?? 0),
    mediaErrosHumanos: Number(row.media_erros_humanos ?? 0),
    qtdEtapas: row.qtd_etapas ?? "",
    dificuldadeDecisoes: row.dificuldade_decisoes ?? "",
    mediaCasosIncompletos: Number(row.media_casos_incompletos ?? 0),
    qtdAplicacoes: row.qtd_aplicacoes ?? "",
    percentualDigital: Number(row.percentual_digital ?? 0),
    dadosEscaneados: row.dados_escaneados ?? "",
    documentacao: Number(row.documentacao ?? 0),
    homologacao: Number(row.homologacao ?? 0),
    operacaoAssistida: Number(row.operacao_assistida ?? 0),
    acrescimoHoras: Number(row.acrescimo_horas ?? 0),
    margemPercentual: Number(row.margem_percentual ?? 15),
    percentualSustentacao: Number(row.percentual_sustentacao ?? 5),
    custoMedioRPA: Number(row.custo_medio_rpa ?? 200),
    comentarios: row.comentarios ?? "",
  };

  if (isAI) {
    return {
      ...base,
      nomeAgente: row.nome ?? "",
      nomeAutomacao: row.nome ?? "",
      padraoERP: row.padrao_erp ?? "",
      nivelRaciocinio: row.nivel_raciocinio ?? "",
      estabilidadeProcesso: row.estabilidade_processo ?? "",
      estabilidadeSistemas: row.estabilidade_sistemas ?? "",
      autenticacaoAvancada: row.autenticacao_avancada ?? "",
      aprendizadoContinuo: row.aprendizado_continuo ?? "",
      apisIntegrados: row.apis_integrados ?? "",
      percentualNaoEstruturado: row.percentual_nao_estruturado ?? "",
    };
  }

  return {
    ...base,
    nomeAutomacao: row.nome ?? "",
    decisaoRegras: row.decisao_regras ?? "",
    mudancaProcesso: row.mudanca_processo ?? "",
    mudancaSistema: row.mudanca_sistema ?? "",
    captcha: row.captcha ?? "",
    picosProcesso: row.picos_processo ?? "",
    citrixVDI: row.citrix_vdi ?? "",
    tiposAcoes: row.tipos_acoes ?? [],
    percentualEstruturado: row.percentual_estruturado ?? "",
  };
}

const FREQ_LABELS: Record<string, string> = {
  diario: "Diária",
  semanal: "Semanal",
  quinzenal: "Quinzenal",
  mensal: "Mensal",
  bimestral: "Bimestral",
  trimestral: "Trimestral",
  semestral: "Semestral",
  anual: "Anual",
  demanda: "Sob demanda",
};

// ── Combobox filter ────────────────────────────────────────────────────────────

interface ComboboxFilterProps {
  icon: React.ElementType;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  allLabel?: string;
}

function ComboboxFilter({ icon: Icon, placeholder, value, onChange, options, allLabel = "Todos" }: ComboboxFilterProps) {
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find(o => o.value === value)?.label ?? value;

  return (
    <div className="flex items-center gap-2 w-full">
      <Icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button className="flex h-8 w-full items-center justify-between rounded-md border border-border bg-muted px-3 text-xs text-left gap-1 focus:outline-none focus:ring-1 focus:ring-ring">
            <span className={value ? "text-foreground truncate" : "text-muted-foreground"}>
              {value ? selectedLabel : placeholder}
            </span>
            <ChevronsUpDown className="w-3 h-3 text-muted-foreground shrink-0" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="p-0 w-56" align="start">
          <Command>
            <CommandInput placeholder={`Buscar...`} className="h-9 text-xs" />
            <CommandList>
              <CommandEmpty className="py-4 text-xs">Nenhum resultado.</CommandEmpty>
              <CommandGroup>
                <CommandItem value="__all__" onSelect={() => { onChange(""); setOpen(false); }}>
                  <Check className={cn("mr-2 h-3.5 w-3.5", !value ? "opacity-100" : "opacity-0")} />
                  {allLabel}
                </CommandItem>
                {options.map(o => (
                  <CommandItem key={o.value} value={o.value} onSelect={() => { onChange(o.value); setOpen(false); }}>
                    <Check className={cn("mr-2 h-3.5 w-3.5", value === o.value ? "opacity-100" : "opacity-0")} />
                    {o.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────────

type SheetState = { open: true; type: "rpa" | "ai"; pendingEdit: { inputs: any; id: string } | null } | { open: false };

const Index = () => {
  const { user } = useAuth();
  const [estimates, setEstimates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [typeDialog, setTypeDialog] = useState(false);
  const [sheet, setSheet] = useState<SheetState>({ open: false });

  const [filterCliente, setFilterCliente] = useState("");
  const [filterArea, setFilterArea] = useState("");
  const [filterResponsavel, setFilterResponsavel] = useState("");
  const [filterTecnologia, setFilterTecnologia] = useState("");

  const loadEstimates = () => {
    setLoading(true);
    apiGetEstimates()
      .then(setEstimates)
      .catch(() => toast({ title: "Erro", description: "Não foi possível carregar as estimativas.", variant: "destructive" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadEstimates(); }, []);

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    try {
      await apiDeleteEstimate(deleteId);
      setEstimates(prev => prev.filter(e => e.id !== deleteId));
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setDeleteId(null);
    }
  };

  const handleEdit = (row: any) => {
    const type = row.type === "ai" ? "ai" : "rpa";
    setSheet({ open: true, type, pendingEdit: { inputs: dbRowToInputs(row), id: row.id } });
  };

  const handleNewType = (type: "rpa" | "ai") => {
    setTypeDialog(false);
    setSheet({ open: true, type, pendingEdit: null });
  };

  const handleSheetSaved = () => {
    setSheet({ open: false });
    loadEstimates();
  };

  const filtered = useMemo(() => {
    return estimates.filter(est => {
      const matchCliente = !filterCliente || est.cliente === filterCliente;
      const matchArea = !filterArea || est.area === filterArea;
      const matchResp = !filterResponsavel || est.responsavel === filterResponsavel;
      const matchTecnologia = !filterTecnologia || est.type === filterTecnologia;
      return matchCliente && matchArea && matchResp && matchTecnologia;
    });
  }, [estimates, filterCliente, filterArea, filterResponsavel, filterTecnologia]);

  // Group by cliente
  const grouped = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const est of filtered) {
      const key = est.cliente || "(Sem cliente)";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(est);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const clienteOptions = useMemo(() =>
    [...new Set(estimates.map(e => e.cliente).filter(Boolean))].sort().map(c => ({ value: c, label: c })),
    [estimates]);

  const responsavelOptions = useMemo(() =>
    [...new Set(estimates.map(e => e.responsavel ?? "").filter(Boolean))].sort().map(r => ({ value: r, label: r })),
    [estimates]);

  const areaOptions = useMemo(() => {
    const savedAreas = new Set(estimates.map(e => e.area).filter(Boolean));
    return AREA_OPTIONS.filter(a => savedAreas.has(a)).map(a => ({ value: a, label: a }));
  }, [estimates]);

  const hasFilters = filterCliente || filterArea || filterResponsavel || filterTecnologia;

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto w-full px-4 py-10 space-y-8">
        {/* Header */}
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

        {/* Filters + Action */}
        <div className="glass-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <span className="text-xs font-display font-semibold uppercase tracking-widest text-muted-foreground">Filtros</span>
              {hasFilters && (
                <Button variant="ghost" size="sm" className="text-xs h-6"
                  onClick={() => { setFilterCliente(""); setFilterArea(""); setFilterResponsavel(""); setFilterTecnologia(""); }}>
                  Limpar
                </Button>
              )}
            </div>
            <Button size="sm" className="font-display text-xs shrink-0" onClick={() => setTypeDialog(true)}>
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              Nova Estimativa
            </Button>
          </div>
          <div className="grid sm:grid-cols-4 gap-3">
            <ComboboxFilter
              icon={BrainCircuit}
              placeholder="Tecnologia"
              value={filterTecnologia}
              onChange={setFilterTecnologia}
              options={[{ value: "rpa", label: "RPA" }, { value: "ai", label: "LYNN - IA" }]}
              allLabel="Todas"
            />
            <ComboboxFilter
              icon={Building2}
              placeholder="Cliente"
              value={filterCliente}
              onChange={setFilterCliente}
              options={clienteOptions}
            />
            <ComboboxFilter
              icon={FolderOpen}
              placeholder="Área"
              value={filterArea}
              onChange={setFilterArea}
              options={areaOptions}
              allLabel="Todas"
            />
            <ComboboxFilter
              icon={User}
              placeholder="Responsável"
              value={filterResponsavel}
              onChange={setFilterResponsavel}
              options={responsavelOptions}
            />
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="glass-card p-12 text-center">
            <p className="text-muted-foreground font-display text-sm">Carregando estimativas...</p>
          </div>
        ) : estimates.length === 0 ? (
          <div className="glass-card p-14 text-center space-y-3">
            <Bot className="w-10 h-10 text-muted-foreground mx-auto opacity-40" />
            <p className="text-muted-foreground font-display text-sm">Nenhuma estimativa salva ainda.</p>
            <Button size="sm" className="font-display text-xs" onClick={() => setTypeDialog(true)}>
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              Criar primeira estimativa
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card p-12 text-center">
            <Filter className="w-10 h-10 text-muted-foreground mx-auto mb-4 opacity-40" />
            <p className="text-muted-foreground font-display text-sm">Nenhuma estimativa encontrada com os filtros aplicados.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {grouped.map(([clienteName, rows]) => (
              <div key={clienteName} className="glass-card overflow-hidden">
                {/* Client header */}
                <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/30">
                  <Building2 className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="font-display font-semibold text-sm text-foreground">{clienteName}</span>
                  <Badge variant="secondary" className="ml-auto text-xs font-display">
                    {rows.length} {rows.length === 1 ? "estimativa" : "estimativas"}
                  </Badge>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-xs font-display w-20">Tipo</TableHead>
                      <TableHead className="text-xs font-display">Nome</TableHead>
                      <TableHead className="text-xs font-display">Área</TableHead>
                      <TableHead className="text-xs font-display">Responsável</TableHead>
                      <TableHead className="text-xs font-display text-right">Frequência</TableHead>
                      <TableHead className="text-xs font-display text-right">Volume</TableHead>
                      <TableHead className="text-xs font-display text-right">Horas</TableHead>
                      <TableHead className="text-xs font-display text-right">Payback</TableHead>
                      <TableHead className="text-xs font-display text-center">Viabilidade</TableHead>
                      <TableHead className="text-xs font-display text-right">Data</TableHead>
                      <TableHead className="w-20" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map(est => {
                      const isAI = est.type === "ai";
                      const inputs = dbRowToInputs(est);
                      const res = isAI ? calculateAI(inputs as AIInputs) : calculateRPA(inputs as RPAInputs);
                      const isOwner = est.created_by === user?.id;
                      const horas = typeof res.propostaHoras === "number"
                        ? `${res.propostaHoras.toFixed(0)}h`
                        : res.propostaHoras;

                      return (
                        <TableRow key={est.id} className="text-xs">
                          <TableCell>
                            {isAI ? (
                              <Badge variant="secondary" className="text-[10px] font-display gap-1 bg-purple-100 text-purple-700 border-0">
                                <BrainCircuit className="w-2.5 h-2.5" /> IA
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[10px] font-display gap-1 bg-blue-100 text-blue-700 border-0">
                                <Bot className="w-2.5 h-2.5" /> RPA
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="font-medium text-foreground max-w-[180px] truncate">
                            {est.nome || "—"}
                          </TableCell>
                          <TableCell className="text-muted-foreground">{est.area || "—"}</TableCell>
                          <TableCell className="text-muted-foreground truncate max-w-[120px]">{est.responsavel || "—"}</TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {FREQ_LABELS[est.frequencia] ?? est.frequencia ?? "—"}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {est.volume_transacoes ? Number(est.volume_transacoes).toLocaleString("pt-BR") : "—"}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground">{horas || "—"}</TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {res.paybackEstimado > 0 ? `${res.paybackEstimado.toFixed(1)}m` : "—"}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant={res.viabilidade === "Viável" ? "default" : "destructive"}
                              className="text-[10px] font-display"
                            >
                              {res.viabilidade || "—"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground whitespace-nowrap">
                            <span className="flex items-center justify-end gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(est.saved_at).toLocaleDateString("pt-BR")}
                            </span>
                          </TableCell>
                          <TableCell>
                            {isOwner && (
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost" size="icon"
                                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                  onClick={() => handleEdit(est)}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost" size="icon"
                                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                  onClick={() => setDeleteId(est.id)}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            ))}
          </div>
        )}

        <footer className="text-center text-xs text-muted-foreground font-display pt-4 flex items-center justify-center gap-1.5">
          <Code2 className="w-3 h-3" />
          Assessment baseado em metodologia de mensuração de esforço
        </footer>
      </div>

      {/* Type selector dialog */}
      <Dialog open={typeDialog} onOpenChange={setTypeDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display">Nova Estimativa</DialogTitle>
            <DialogDescription className="text-xs">
              Selecione o tipo de automação para continuar.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={() => handleNewType("rpa")}
              className="flex flex-col items-center gap-3 p-5 rounded-lg border border-border hover:border-primary/50 hover:bg-primary/5 transition-colors group"
            >
              <Bot className="w-8 h-8 text-primary" />
              <span className="font-display font-semibold text-sm text-foreground">RPA</span>
              <span className="text-xs text-muted-foreground text-center">Automação de processos robóticos</span>
            </button>
            <button
              onClick={() => handleNewType("ai")}
              className="flex flex-col items-center gap-3 p-5 rounded-lg border border-border hover:border-accent/50 hover:bg-accent/5 transition-colors group"
            >
              <BrainCircuit className="w-8 h-8 text-accent" />
              <span className="font-display font-semibold text-sm text-foreground">LYNN - IA</span>
              <span className="text-xs text-muted-foreground text-center">Agente de inteligência artificial</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Estimate form sheet */}
      <EstimateFormSheet
        open={sheet.open}
        onOpenChange={open => { if (!open) setSheet({ open: false }); }}
        type={sheet.open ? sheet.type : null}
        pendingEdit={sheet.open ? sheet.pendingEdit : null}
        onSaved={handleSheetSaved}
      />

      {/* Delete confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={open => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display">Excluir estimativa</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir esta estimativa? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
};

export default Index;
