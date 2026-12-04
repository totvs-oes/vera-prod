import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Save, Pencil, Trash2, Calendar, Building2, Bot, Filter, User, FolderOpen, BrainCircuit, ChevronsUpDown, Check, ChevronDown, ChevronRight, TableProperties, Power, Presentation, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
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
import { RPAInputs, calculateRPA, AREA_OPTIONS } from "@/lib/rpa-calculator";
import { AIInputs, calculateAI, blankAnaliseTecnica } from "@/lib/ai-calculator";
import { apiGetEstimates, apiDeleteEstimate, apiSetEstimateAtivo, apiGetPremises, apiGetBusinessCases, apiGetClient } from "@/lib/api";
import { montarDadosApresentacao, baixarApresentacaoHtml, type EstimateRow, type SecoesSelecionadas } from "@/lib/apresentacao-html";
import { ApresentacaoDialog } from "@/components/rpa/ApresentacaoDialog";
import type { SavedBusinessCase } from "@/types/businessCase";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { EstimateBulkEditModal } from "@/components/rpa/EstimateBulkEditModal";

function dbRowToInputs(row: any): any {
  const isAI = row.type === "ai";
  const base = {
    _type: row.type,
    clienteId: row.client_id != null ? String(row.client_id) : null,
    cliente: row.cliente ?? "",
    area: row.area ?? "",
    responsavel: row.responsavel ?? "",
    sistemasUtilizados: row.sistemas_utilizados ?? "",
    clienteJaPossuiApis: row.cliente_ja_possui_apis ?? "",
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
    custoMedioRPA: Number(row.custo_medio_rpa ?? 0),
    custoImplantacao: Number(row.custo_implantacao ?? 0),
    comentarios: row.comentarios ?? "",
    // Mescla sobre o default para garantir que scorecard/matriz existam mesmo em linhas antigas
    // salvas como {} — senão a validação da Análise Técnica quebra ao editar.
    analiseTecnica: { ...blankAnaliseTecnica(), ...(row.analise_tecnica ?? {}) },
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

// ── Combobox filter ──────────────────────────────────────────────────────────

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
            <CommandInput placeholder={`Buscar ${placeholder.toLowerCase()}...`} className="h-9 text-xs" />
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

// ── Apresentação HTML ────────────────────────────────────────────────────────

const normNome = (s?: string | null) => (s ?? "").trim().toLowerCase();

// Monta e baixa a apresentação do cliente com as estimativas ATIVAS, as premissas
// técnicas de cada uma, as premissas gerais cadastradas e o business case mais recente.
async function baixarApresentacao(clienteName: string, rows: EstimateRow[], secoes: SecoesSelecionadas): Promise<boolean> {
  const ativas = rows.filter((r) => r.ativo !== false);
  if (ativas.length === 0) {
    toast.error("Ative ao menos uma estimativa para gerar a apresentação.");
    return false;
  }
  const clientId = ativas.find((r) => r.client_id != null)?.client_id;
  const [premissas, cases, cliente] = await Promise.all([
    apiGetPremises().catch(() => [] as string[]),
    apiGetBusinessCases().catch(() => [] as SavedBusinessCase[]),
    clientId != null ? apiGetClient(String(clientId)).catch(() => null) : Promise.resolve(null),
  ]);
  // A lista já vem do mais recente para o mais antigo.
  const businessCase =
    (cases as SavedBusinessCase[]).find((c) => clientId != null && c.clientId === String(clientId)) ??
    (cases as SavedBusinessCase[]).find((c) => normNome(c.clientName) === normNome(clienteName)) ??
    null;
  const dados = montarDadosApresentacao(ativas, {
    cliente: { nome: cliente?.name ?? clienteName, fantasia: cliente?.nomeFantasia, segmento: cliente?.segmento },
    premissas,
    businessCase,
    secoes,
  });
  baixarApresentacaoHtml(dados);
  return true;
}

// ── Client group ─────────────────────────────────────────────────────────────

function ClientGroup({ clienteName, rows, user, isAdmin, canEdit, canDelete, onEdit, onDelete, onBulkEdit, onToggleAtivo, onToggleAtivoAll }: {
  clienteName: string;
  rows: any[];
  user: any;
  isAdmin: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (est: any) => void;
  onDelete: (id: string) => void;
  onBulkEdit: (rows: any[]) => void;
  onToggleAtivo: (id: string, value: boolean) => void;
  onToggleAtivoAll: (rows: any[], value: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [escolhendo, setEscolhendo] = useState(false);

  const handleApresentacao = async (secoes: SecoesSelecionadas) => {
    setGerando(true);
    try {
      if (await baixarApresentacao(clienteName, rows, secoes)) setEscolhendo(false);
    } catch (err) {
      toast.error(`Erro ao gerar a apresentação: ${err instanceof Error ? err.message : ""}`);
    } finally {
      setGerando(false);
    }
  };

  const allChecked = rows.length > 0 && rows.every((r) => r.ativo !== false);
  const ativasCount = rows.filter((r) => r.ativo !== false).length;
  const inativasCount = rows.length - ativasCount;

  return (
    <div className="glass-card overflow-hidden">
      {/* Client header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/30">
        <button
          type="button"
          onClick={() => setExpanded(v => !v)}
          className="flex items-center gap-2 flex-1 text-left hover:opacity-80 transition-opacity"
        >
          <Building2 className="w-4 h-4 text-muted-foreground shrink-0" />
          <span className="font-display font-semibold text-sm text-foreground flex-1">{clienteName}</span>
          <Badge variant="secondary" className="text-xs font-display">
            {rows.length} {rows.length === 1 ? "estimativa" : "estimativas"}
          </Badge>
          <Badge variant="outline" className="text-xs font-display border-primary/40 text-primary">
            {ativasCount} {ativasCount === 1 ? "ativa" : "ativas"}
          </Badge>
          <Badge variant="outline" className="text-xs font-display border-muted-foreground/40 text-muted-foreground">
            {inativasCount} {inativasCount === 1 ? "inativa" : "inativas"}
          </Badge>
          {expanded
            ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          }
        </button>
        <div className="flex items-center gap-1.5 shrink-0" title="Ativar/desativar todas as estimativas deste cliente">
          <span className="text-xs text-muted-foreground font-display hidden sm:inline">
            {allChecked ? "Todas ativas" : "Ativar todas"}
          </span>
          <Switch checked={allChecked} onCheckedChange={(value) => onToggleAtivoAll(rows, value)} />
        </div>
        <button
          type="button"
          onClick={() => onBulkEdit(rows)}
          title="Editar estimativas em tabela"
          className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
        >
          <TableProperties className="w-3.5 h-3.5" />
          Editar tudo
        </button>
        <button
          type="button"
          onClick={() => setEscolhendo(true)}
          disabled={gerando || ativasCount === 0}
          title={ativasCount === 0 ? "Ative ao menos uma estimativa para gerar a apresentação" : "Baixar apresentação em HTML com as estimativas ativas"}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-50 disabled:pointer-events-none transition-colors shrink-0"
        >
          {gerando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Presentation className="w-3.5 h-3.5" />}
          Apresentação
        </button>
      </div>
      <ApresentacaoDialog
        open={escolhendo}
        onOpenChange={setEscolhendo}
        clienteName={clienteName}
        gerando={gerando}
        onGerar={handleApresentacao}
      />

      {/* Estimates */}
      {expanded && (
        <AnimatePresence>
          {rows.map((est) => {
            const isAI = est.type === "ai";
            const inputs = dbRowToInputs(est);
            const res = isAI ? calculateAI(inputs as AIInputs) : calculateRPA(inputs as RPAInputs);
            const isOwner = est.created_by === user?.id;

            return (
              <motion.div
                key={est.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -16 }}
                className="px-4 py-3 border-b border-border last:border-0"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isAI ? <BrainCircuit className="w-4 h-4 text-accent shrink-0" /> : <Bot className="w-4 h-4 text-primary shrink-0" />}
                      <h3 className="font-display font-semibold text-sm text-foreground truncate">{est.nome}</h3>
                      <Badge variant="secondary" className="text-xs font-display">{isAI ? "LYNN - IA" : "RPA"}</Badge>
                      <Badge variant={res.viabilidade === "Viável" ? "default" : "destructive"} className="text-xs font-display">{res.viabilidade || "—"}</Badge>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1"><FolderOpen className="w-3 h-3" />{est.area || "—"}</span>
                      <span className="flex items-center gap-1"><User className="w-3 h-3" />{est.responsavel || "—"}</span>
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(est.saved_at).toLocaleDateString("pt-BR")}</span>
                    </div>
                    <div className="flex gap-4 text-xs text-muted-foreground flex-wrap">
                      <span>Horas: <span className="text-foreground font-semibold">{typeof res.propostaHoras === "number" ? `${res.propostaHoras.toFixed(0)}h` : res.propostaHoras}</span></span>
                      <span>Payback: <span className="text-foreground font-semibold">{res.paybackEstimado.toFixed(1)} meses</span></span>
                      <span>ROI Anual: <span className="text-foreground font-semibold">R$ {res.beneficiosAnuais.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></span>
                      {est.created_by_name && <span className="text-muted-foreground/60">por {est.created_by_name}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center gap-1.5" title="Ativar/desativar esta estimativa">
                      <span className="text-xs text-muted-foreground font-display">
                        {est.ativo !== false ? "Ativa" : "Inativa"}
                      </span>
                      <Switch
                        checked={est.ativo !== false}
                        onCheckedChange={(value) => onToggleAtivo(est.id, value)}
                      />
                    </div>
                    {(isOwner || canEdit || canDelete) && (
                      <>
                        {(isOwner || canEdit) && (
                          <Button variant="outline" size="sm" onClick={() => onEdit(est)} className="font-display text-xs">
                            <Pencil className="w-3.5 h-3.5 mr-1" />Editar
                          </Button>
                        )}
                        {(isOwner || canDelete) && (
                          <Button variant="ghost" size="sm" onClick={() => onDelete(est.id)} className="text-destructive hover:text-destructive">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      )}
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

interface Props {
  onEdit: (inputs: any, estimateId: string) => void;
  initialCliente?: string;
}

const SavedEstimatesTab = ({ onEdit, initialCliente }: Props) => {
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canEdit = isAdmin || can('calculadora', 'edit');
  const canDelete = isAdmin || can('calculadora', 'delete');
  const [estimates, setEstimates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [filterCliente, setFilterCliente] = useState(initialCliente ?? "");
  const [filterArea, setFilterArea] = useState("");
  const [filterResponsavel, setFilterResponsavel] = useState("");
  const [filterTecnologia, setFilterTecnologia] = useState("");
  const [filterAtivo, setFilterAtivo] = useState("");
  const [bulkEdit, setBulkEdit] = useState<{ clienteName: string; rows: any[] } | null>(null);

  const loadEstimates = () =>
    apiGetEstimates()
      .then(setEstimates)
      .catch(() => toast.error("Erro", { description: "Não foi possível carregar as estimativas." }))
      .finally(() => setLoading(false));

  useEffect(() => { loadEstimates(); }, []);

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    try {
      await apiDeleteEstimate(deleteId);
      setEstimates((prev) => prev.filter((e) => e.id !== deleteId));
    } catch (err: any) {
      toast.error("Erro", { description: err.message });
    } finally {
      setDeleteId(null);
    }
  };

  const handleEdit = (row: any) => {
    onEdit(dbRowToInputs(row), row.id);
  };

  const handleToggleAtivo = async (id: string, value: boolean) => {
    const previous = estimates;
    const est = estimates.find((e) => e.id === id);
    setEstimates((prev) => prev.map((e) => (e.id === id ? { ...e, ativo: value } : e)));
    try {
      await apiSetEstimateAtivo(id, value);
      const nomePart = est?.nome ? `"${est.nome}" foi ${value ? "ativada" : "desativada"}.` : "";
      toast.success(value ? "Estimativa ativada" : "Estimativa desativada", {
        description: value
          ? nomePart || undefined
          : `${nomePart} Ela não será considerada nos filtros e indicadores.`.trim(),
      });
    } catch (err: any) {
      setEstimates(previous);
      toast.error("Erro", { description: err.message ?? "Não foi possível atualizar o status da estimativa." });
    }
  };

  const handleToggleAtivoAll = async (rows: any[], value: boolean) => {
    const ids = new Set(rows.map((r) => r.id));
    const previous = estimates;
    setEstimates((prev) => prev.map((e) => (ids.has(e.id) ? { ...e, ativo: value } : e)));
    try {
      await Promise.all(rows.map((r) => apiSetEstimateAtivo(r.id, value)));
      const countPart = `${rows.length} ${rows.length === 1 ? "estimativa foi" : "estimativas foram"} ${value ? "ativadas" : "desativadas"}.`;
      toast.success(value ? "Estimativas ativadas" : "Estimativas desativadas", {
        description: value ? countPart : `${countPart} Elas não serão consideradas nos filtros e indicadores.`,
      });
    } catch (err: any) {
      setEstimates(previous);
      toast.error("Erro", { description: err.message ?? "Não foi possível atualizar o status das estimativas." });
    }
  };

  const filtered = useMemo(() => {
    return estimates.filter((est) => {
      const matchCliente = !filterCliente || est.cliente === filterCliente;
      const matchArea = !filterArea || est.area === filterArea;
      const matchResp = !filterResponsavel || est.responsavel === filterResponsavel;
      const matchTecnologia = !filterTecnologia || est.type === filterTecnologia;
      const matchAtivo = !filterAtivo || (filterAtivo === "ativas" ? est.ativo !== false : est.ativo === false);
      return matchCliente && matchArea && matchResp && matchTecnologia && matchAtivo;
    });
  }, [estimates, filterCliente, filterArea, filterResponsavel, filterTecnologia, filterAtivo]);

  const grouped = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const est of filtered) {
      const key = est.cliente || "(Sem cliente)";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(est);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b, "pt-BR"));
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

  const tecnologiaOptions = [
    { value: "rpa", label: "RPA" },
    { value: "ai", label: "LYNN - IA" },
  ];

  const ativoOptions = [
    { value: "ativas", label: "Ativas" },
    { value: "inativas", label: "Inativas" },
  ];

  const hasFilters = filterCliente || filterArea || filterResponsavel || filterTecnologia || filterAtivo;

  if (loading) {
    return (
      <div className="glass-card p-12 text-center">
        <p className="text-muted-foreground font-display text-sm">Carregando estimativas...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="glass-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <span className="text-xs font-display font-semibold uppercase tracking-widest text-muted-foreground">Filtros</span>
          {hasFilters && (
            <Button variant="ghost" size="sm" className="text-xs h-6 ml-auto" onClick={() => { setFilterCliente(""); setFilterArea(""); setFilterResponsavel(""); setFilterTecnologia(""); setFilterAtivo(""); }}>
              Limpar
            </Button>
          )}
        </div>
        <div className="grid sm:grid-cols-5 gap-3">
          <ComboboxFilter
            icon={BrainCircuit}
            placeholder="Tecnologia"
            value={filterTecnologia}
            onChange={setFilterTecnologia}
            options={tecnologiaOptions}
            allLabel="Todas"
          />
          <ComboboxFilter
            icon={Building2}
            placeholder="Cliente"
            value={filterCliente}
            onChange={setFilterCliente}
            options={clienteOptions}
            allLabel="Todos"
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
            allLabel="Todos"
          />
          <ComboboxFilter
            icon={Power}
            placeholder="Status"
            value={filterAtivo}
            onChange={setFilterAtivo}
            options={ativoOptions}
            allLabel="Todos"
          />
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
        <div className="space-y-4">
          {grouped.map(([clienteName, rows]) => (
            <ClientGroup
              key={clienteName}
              clienteName={clienteName}
              rows={rows}
              user={user}
              isAdmin={isAdmin}
              canEdit={canEdit}
              canDelete={canDelete}
              onEdit={handleEdit}
              onDelete={(id) => setDeleteId(id)}
              onBulkEdit={(r) => setBulkEdit({ clienteName, rows: r })}
              onToggleAtivo={handleToggleAtivo}
              onToggleAtivoAll={handleToggleAtivoAll}
            />
          ))}
        </div>
      )}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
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

      {bulkEdit && (
        <EstimateBulkEditModal
          clienteName={bulkEdit.clienteName}
          rows={bulkEdit.rows}
          open={!!bulkEdit}
          onClose={() => setBulkEdit(null)}
          onSaved={loadEstimates}
        />
      )}
    </div>
  );
};

export default SavedEstimatesTab;
