import { useState, useEffect, useMemo, useRef } from "react";
import {
  Building2, TrendingUp, Clock, DollarSign, Users, AlertTriangle,
  BarChart3, CheckSquare, Square, ChevronDown, Info, Loader2, Download,
  ArrowUpDown, ArrowUp, ArrowDown, MessageSquare, Send, Trash2,
  GripVertical, RotateCcw, Columns3,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine, Legend,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import AppLayout from "@/components/AppLayout";
import { ClientComboboxField } from "@/components/ClientComboboxField";
import { apiGetEstimates, apiUpdateEstimate, apiGetClientComments, apiAddClientComment, apiDeleteClientComment, ClientComment } from "@/lib/api";
import { exportAIBatchToCSV } from "@/lib/export-utils";
import { calculateRPA, FREQUENCIA_OPTIONS } from "@/lib/rpa-calculator";
import { calculateAI, AIInputs, AIResults } from "@/lib/ai-calculator";
import { dbRowToInputs } from "@/lib/estimate-metrics";
import { useAuth } from "@/context/AuthContext";
import { toast } from "@/hooks/use-toast";

// ── helpers ──────────────────────────────────────────────────────────────────

function paybackColor(months: number): string {
  if (months < 12) return "#22c55e";
  if (months <= 24) return "#eab308";
  return "#ef4444";
}

function paybackLabel(months: number): string {
  if (months < 12) return "< 12 meses";
  if (months <= 24) return "12–24 meses";
  return "> 24 meses";
}

function fmt(n: number) {
  return n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}
function fmtR(n: number) {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtPct(n: number) {
  return `${n.toFixed(1)}%`;
}

// ── detail table: reorderable columns ────────────────────────────────────────
// "Nome" fica fixo (sticky) como primeira coluna; as demais podem ser arrastadas.

const DETAIL_COLUMN_DEFS: { key: string; label: string; align: "left" | "right" }[] = [
  { key: "tipo",                label: "Tipo",                         align: "left"  },
  { key: "frequencia",          label: "Frequência",                   align: "left"  },
  { key: "volume",              label: "Volume de Transações",         align: "right" },
  { key: "tempoMedio",          label: "Tempo Médio/Transação (min)",  align: "right" },
  { key: "horas",               label: "Horas",                        align: "right" },
  { key: "sustentacao",         label: "Hrs Sustentação",              align: "right" },
  { key: "pctsustentacao",      label: "% Sustentação",                align: "right" },
  { key: "margem",              label: "Margem (%)",                   align: "right" },
  { key: "recorrente",          label: "Val. Recorrente/Mês",          align: "right" },
  { key: "margemrecorrente",    label: "Margem recorrente (%)",        align: "right" },
  { key: "recorrentecommargem", label: "Recorrente com margem",        align: "right" },
  { key: "anual",               label: "Recorrência Anual",            align: "right" },
  { key: "retorno",             label: "Retorno Anual",                align: "right" },
  { key: "roi",                 label: "ROI %",                        align: "right" },
  { key: "payback",             label: "Payback",                      align: "right" },
  { key: "breakeven",           label: "Break Even",                   align: "right" },
  { key: "fteasis",             label: "FTE As Is",                    align: "right" },
  { key: "ftetobe",             label: "FTE To Be",                    align: "right" },
  { key: "retrabalho",          label: "Retrabalho",                   align: "right" },
  { key: "implantacao",         label: "Custo Implantação",            align: "right" },
];

const DEFAULT_DETAIL_COLUMN_ORDER = DETAIL_COLUMN_DEFS.map((c) => c.key);
const DETAIL_COLUMN_ORDER_STORAGE_KEY = "client-analysis-detail-column-order";
const DETAIL_HIDDEN_COLUMNS_STORAGE_KEY = "client-analysis-detail-hidden-columns";

function SortableColumnHeader({ id, label, align, sortCol, sortDir, onSort }: {
  id: string; label: string; align: "left" | "right";
  sortCol: string | null; sortDir: "asc" | "desc"; onSort: (key: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 };
  const Icon = sortCol === id ? (sortDir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;

  return (
    <th ref={setNodeRef} style={style} className={`py-2 pr-4 text-${align} select-none whitespace-nowrap`}>
      <span className="inline-flex items-center gap-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing touch-none text-muted-foreground/40 hover:text-muted-foreground transition-colors shrink-0"
          title="Arrastar para reordenar"
        >
          <GripVertical className="w-3 h-3" />
        </button>
        <span
          onClick={() => onSort(id)}
          className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground transition-colors"
        >
          {align === "right" && <Icon className="w-3 h-3 shrink-0" />}
          {label}
          {align === "left" && <Icon className="w-3 h-3 shrink-0" />}
        </span>
      </span>
    </th>
  );
}

// ── custom scatter dot with label ────────────────────────────────────────────

const CustomDot = (props: any) => {
  const { cx, cy, payload, data, selectedIdx } = props;
  const idx = Array.isArray(data) ? data.indexOf(payload) : -1;
  const isSelected = selectedIdx != null && selectedIdx === idx;
  const isDimmed = selectedIdx != null && !isSelected;
  return (
    <g>
      <circle
        cx={cx} cy={cy} r={payload.r}
        fill={payload.color}
        fillOpacity={isDimmed ? 0.25 : 0.85}
        stroke="#fff"
        strokeWidth={isSelected ? 2.5 : 1.5}
        style={{ transition: "fill-opacity 0.15s, stroke-width 0.15s" }}
      />
      {idx >= 0 && (
        <text
          x={cx} y={cy} textAnchor="middle" dominantBaseline="central"
          fill="#0f172a" fontSize={10} fontWeight={700} fontFamily="sans-serif"
          opacity={isDimmed ? 0.5 : 1}
        >
          {idx + 1}
        </text>
      )}
    </g>
  );
};

function ChartPointTooltipBody({ d }: { d: any }) {
  return (
    <div className="glass-card p-3 text-xs space-y-1 min-w-[180px]">
      <p className="font-display font-semibold text-foreground">{d.label}</p>
      <p className="text-muted-foreground">{d.type === "ai" ? "LYNN - IA" : "RPA"}</p>
      <p>Esforço: <span className="text-foreground font-semibold">{d.x}h</span></p>
      <p>Sustentação: <span className="text-foreground font-semibold">{typeof d.horasSustentacao === "number" ? `${d.horasSustentacao}h` : "—"}</span></p>
      <p>Retorno Anual: <span className="text-foreground font-semibold">{fmtR(d.y)}</span></p>
      <p>Payback: <span className="font-semibold" style={{ color: d.color }}>{d.payback.toFixed(1)} meses</span></p>
    </div>
  );
}

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  return <ChartPointTooltipBody d={payload[0].payload} />;
};

// ── stat card ─────────────────────────────────────────────────────────────────

function StatCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="glass-card p-4 space-y-1">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-xs font-display uppercase tracking-widest">{label}</span>
      </div>
      <p className="text-xl font-display font-bold text-primary">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

// ── comments panel ────────────────────────────────────────────────────────────

function CommentsPanel({ clientName, currentUserId, isAdmin, canWrite, canDelete }: {
  clientName: string;
  currentUserId: string;
  isAdmin: boolean;
  canWrite: boolean;
  canDelete: boolean;
}) {
  const [comments, setComments] = useState<ClientComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setLoading(true);
    apiGetClientComments(clientName)
      .then(setComments)
      .catch(() => toast({ title: 'Erro', description: 'Não foi possível carregar os comentários.', variant: 'destructive' }))
      .finally(() => setLoading(false));
  }, [clientName]);

  const handleSubmit = async () => {
    if (!text.trim()) return;
    setSubmitting(true);
    try {
      const comment = await apiAddClientComment(clientName, text.trim());
      setComments(prev => [comment, ...prev]);
      setText('');
      textareaRef.current?.focus();
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message ?? 'Não foi possível salvar.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await apiDeleteClientComment(id);
      setComments(prev => prev.filter(c => c.id !== id));
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message ?? 'Não foi possível excluir.', variant: 'destructive' });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="glass-card p-5 space-y-4">
      <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-foreground/80 flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-primary" />
        Anotações Executivas
        {comments.length > 0 && (
          <span className="ml-1 text-[10px] font-normal normal-case tracking-normal">
            ({comments.length})
          </span>
        )}
      </h2>

      {/* Input — only shown when user has write permission */}
      {canWrite && (
        <>
          <div className="flex gap-2 items-end">
            <textarea
              ref={textareaRef}
              rows={2}
              className="flex-1 rounded-md border border-border bg-muted px-3 py-2 text-sm placeholder:focus:outline-none focus:ring-1 focus:ring-ring resize-none"
              placeholder="Adicionar anotação ou observação..."
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSubmit(); }}
              disabled={submitting}
            />
            <button
              onClick={handleSubmit}
              disabled={submitting || !text.trim()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors shrink-0"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Enviar
            </button>
          </div>
          <p className="text-[10px] -mt-2">Ctrl+Enter para enviar</p>
        </>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : comments.length === 0 ? (
        <p className="text-xs py-2">Nenhuma anotação ainda. Seja o primeiro a registrar.</p>
      ) : (
        <div className="space-y-2">
          {comments.map(c => {
            const canDeleteComment = canDelete && (c.userId === currentUserId || isAdmin);
            return (
              <div key={c.id} className="flex gap-3 p-3 rounded-lg bg-muted/40 border border-border/50 group">
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-foreground">{c.userName}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(c.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-sm text-foreground/90 whitespace-pre-wrap">{c.text}</p>
                </div>
                {canDeleteComment && (
                  <button
                    onClick={() => handleDelete(c.id)}
                    disabled={deletingId === c.id}
                    className="shrink-0 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50 mt-0.5"
                  >
                    {deletingId === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── page ──────────────────────────────────────────────────────────────────────

const ClientAnalysis = () => {
  const { user, can } = useAuth();
  const isAdmin = user?.role === 'admin';
  const canWrite = isAdmin || can('painel_executivo', 'write');
  const canDelete = isAdmin || can('painel_executivo', 'delete');
  const [allEstimates, setAllEstimates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCliente, setSelectedCliente] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [recorrenteDisplay, setRecorrenteDisplay] = useState<Record<string, string>>({});
  const [sustentacaoDisplay, setSustentacaoDisplay] = useState<Record<string, string>>({});
  const [margemDisplay, setMargemDisplay] = useState<Record<string, string>>({});
  const [implantacaoDisplay, setImplantacaoDisplay] = useState<Record<string, string>>({});
  const [margemRecorrenteDisplay, setMargemRecorrenteDisplay] = useState<Record<string, string>>({});
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [legendHover, setLegendHover] = useState<{ d: any; x: number; y: number } | null>(null);
  const [selectedLegendIdx, setSelectedLegendIdx] = useState<number | null>(null);
  const [columnOrder, setColumnOrder] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DETAIL_COLUMN_ORDER_STORAGE_KEY) ?? "null");
      if (Array.isArray(saved) && saved.length === DEFAULT_DETAIL_COLUMN_ORDER.length && saved.every((k) => DEFAULT_DETAIL_COLUMN_ORDER.includes(k))) {
        return saved;
      }
    } catch { /* ignore */ }
    return DEFAULT_DETAIL_COLUMN_ORDER;
  });

  useEffect(() => {
    localStorage.setItem(DETAIL_COLUMN_ORDER_STORAGE_KEY, JSON.stringify(columnOrder));
  }, [columnOrder]);

  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DETAIL_HIDDEN_COLUMNS_STORAGE_KEY) ?? "null");
      if (Array.isArray(saved) && saved.every((k) => DEFAULT_DETAIL_COLUMN_ORDER.includes(k))) {
        return new Set(saved);
      }
    } catch { /* ignore */ }
    return new Set();
  });

  useEffect(() => {
    localStorage.setItem(DETAIL_HIDDEN_COLUMNS_STORAGE_KEY, JSON.stringify(Array.from(hiddenColumns)));
  }, [hiddenColumns]);

  const toggleColumnVisibility = (key: string) => {
    setHiddenColumns((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const visibleColumnOrder = useMemo(
    () => columnOrder.filter((k) => !hiddenColumns.has(k)),
    [columnOrder, hiddenColumns]
  );

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(col);
      setSortDir("asc");
    }
  };

  useEffect(() => {
    apiGetEstimates()
      .then((data) => {
        setAllEstimates(data);
      })
      .catch(() => toast({ title: "Erro", description: "Não foi possível carregar as estimativas.", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, []);

  const clienteEstimates = useMemo(() => {
    if (!selectedCliente) return [];
    return allEstimates.filter((e) => e.cliente === selectedCliente);
  }, [allEstimates, selectedCliente]);

  // Inicializa a seleção a partir do campo `ativo` do banco, só quando o cliente selecionado muda (não a cada save de campo).
  // Marcar/desmarcar aqui é só local — não grava `ativo` no banco.
  useEffect(() => {
    setSelected(new Set(clienteEstimates.filter((e) => e.ativo !== false).map((e) => e.id)));
  }, [selectedCliente]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleAll = () => {
    if (selected.size === clienteEstimates.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(clienteEstimates.map((e) => e.id)));
    }
  };

  // compute results for each estimate
  const enriched = useMemo(() => {
    return clienteEstimates.map((row) => {
      const inputs = dbRowToInputs(row);
      const overrideStr = recorrenteDisplay[row.id];
      const custoRecorrente = overrideStr !== undefined ? (Number(overrideStr) || 0) : inputs.custoMedioRPA;
      const sustentacaoStr = sustentacaoDisplay[row.id];
      const percentualSustentacao = sustentacaoStr !== undefined ? (Number(sustentacaoStr) || 0) : inputs.percentualSustentacao;
      const margemStr = margemDisplay[row.id];
      const margemPercentual = margemStr !== undefined ? (Number(margemStr) || 0) : inputs.margemPercentual;
      const implantacaoStr = implantacaoDisplay[row.id];
      const custoImplantacao = implantacaoStr !== undefined ? (Number(implantacaoStr.replace(/\./g, '').replace(',', '.')) || 0) : inputs.custoImplantacao;
      const margemRecorrenteStr = margemRecorrenteDisplay[row.id];
      const margemRecorrente = margemRecorrenteStr !== undefined ? (Number(margemRecorrenteStr) || 0) : inputs.margemRecorrente;
      const recorrenteComMargem = custoRecorrente * (1 + margemRecorrente / 100);
      const modifiedInputs = { ...inputs, custoMedioRPA: recorrenteComMargem, percentualSustentacao, margemPercentual, custoImplantacao, margemRecorrente };
      const results = row.type === "ai" ? calculateAI(modifiedInputs) : calculateRPA(modifiedInputs);
      const horas = typeof results.propostaHoras === "number" ? results.propostaHoras : 0;
      const investimentoAnual = recorrenteComMargem * 12;
      const roi = investimentoAnual > 0 ? ((results.beneficiosAnuais - investimentoAnual) / investimentoAnual) * 100 : 0;
      const fteToBe = results.fteInvestido * (1 - results.percentualAutomacao);
      const breakEvenDefault = results.beneficiosAnuais / 12;
      return { row, inputs: modifiedInputs, results, horas, investment: investimentoAnual, roi, fteToBe, custoRecorrente, custoImplantacao, breakEvenDefault, margemRecorrente, recorrenteComMargem };
    });
  }, [clienteEstimates, recorrenteDisplay, implantacaoDisplay, margemRecorrenteDisplay]);

  // aggregate only selected
  const agg = useMemo(() => {
    const items = enriched.filter((e) => selected.has(e.row.id));
    const totalHoras = items.reduce((s, e) => s + e.horas, 0);
    const totalInvestment = items.reduce((s, e) => s + e.investment, 0);
    const totalAnual = items.reduce((s, e) => s + e.results.beneficiosAnuais, 0);
    const totalMensal = items.reduce((s, e) => s + e.results.beneficiosMensais, 0);
    const totalFteAsIs = items.reduce((s, e) => s + e.results.fteInvestido, 0);
    const totalFteToBe = items.reduce((s, e) => s + e.fteToBe, 0);
    const totalRetrabalho = items.reduce((s, e) => s + e.results.custoRetrabalho, 0);
    const roiTotal = totalInvestment > 0 ? ((totalAnual - totalInvestment) / totalInvestment) * 100 : 0;
    const avgPayback = items.length > 0 ? items.reduce((s, e) => s + e.results.paybackEstimado, 0) / items.length : 0;
    const avgBreakEven = items.length > 0 ? items.reduce((s, e) => s + e.breakEvenDefault, 0) / items.length : 0;
    const totalSustentacao = items.reduce((s, e) => s + (typeof e.results.horasSustentacao === "number" ? e.results.horasSustentacao : 0), 0);
    const avgPctSustentacao = items.length > 0 ? items.reduce((s, e) => s + e.inputs.percentualSustentacao, 0) / items.length : 0;
    const avgMargem = items.length > 0 ? items.reduce((s, e) => s + e.inputs.margemPercentual, 0) / items.length : 0;
    const totalImplantacao = items.reduce((s, e) => s + e.custoImplantacao, 0);
    const totalRecorrente = items.reduce((s, e) => s + e.custoRecorrente, 0);
    const avgMargemRecorrente = items.length > 0 ? items.reduce((s, e) => s + e.margemRecorrente, 0) / items.length : 0;
    const totalRecorrenteComMargem = items.reduce((s, e) => s + e.recorrenteComMargem, 0);
    return { totalHoras, totalInvestment, totalAnual, totalMensal, totalFteAsIs, totalFteToBe, totalRetrabalho, roiTotal, avgPayback, avgBreakEven, totalSustentacao, avgPctSustentacao, avgMargem, totalImplantacao, totalRecorrente, avgMargemRecorrente, totalRecorrenteComMargem, count: items.length };
  }, [enriched, selected]);

  // scatter chart data
  const chartData = useMemo(() => {
    return enriched
      .filter((e) => selected.has(e.row.id))
      .map((e) => {
        const horas = e.horas;
        const r = Math.max(8, Math.min(28, Math.sqrt(horas) * 1.5));
        return {
          x: parseFloat(e.horas.toFixed(0)),
          y: parseFloat(e.results.beneficiosAnuais.toFixed(0)),
          label: e.row.nome,
          type: e.row.type,
          color: paybackColor(e.results.paybackEstimado),
          payback: e.results.paybackEstimado,
          horas: e.results.propostaHoras,
          horasSustentacao: e.results.horasSustentacao,
          r,
        };
      })
      .sort((a, b) => b.y - a.y);
  }, [enriched, selected]);

  const sortedEnriched = useMemo(() => {
    if (!sortCol) return enriched;
    return [...enriched].sort((a, b) => {
      let av: number | string = 0;
      let bv: number | string = 0;
      switch (sortCol) {
        case "nome":        av = a.row.nome ?? ""; bv = b.row.nome ?? ""; break;
        case "tipo":        av = a.row.type ?? ""; bv = b.row.type ?? ""; break;
        case "horas":       av = a.horas; bv = b.horas; break;
        case "recorrente":  av = a.custoRecorrente; bv = b.custoRecorrente; break;
        case "margemrecorrente": av = a.margemRecorrente; bv = b.margemRecorrente; break;
        case "recorrentecommargem": av = a.recorrenteComMargem; bv = b.recorrenteComMargem; break;
        case "anual":       av = a.investment; bv = b.investment; break;
        case "retorno":     av = a.results.beneficiosAnuais; bv = b.results.beneficiosAnuais; break;
        case "roi":         av = a.roi; bv = b.roi; break;
        case "payback":     av = a.results.paybackEstimado; bv = b.results.paybackEstimado; break;
        case "breakeven":   av = a.breakEvenDefault; bv = b.breakEvenDefault; break;
        case "fteasis":       av = a.results.fteInvestido; bv = b.results.fteInvestido; break;
        case "ftetobe":       av = a.fteToBe; bv = b.fteToBe; break;
        case "retrabalho":    av = a.results.custoRetrabalho; bv = b.results.custoRetrabalho; break;
        case "implantacao":   av = a.custoImplantacao; bv = b.custoImplantacao; break;
        case "sustentacao":   av = typeof a.results.horasSustentacao === "number" ? a.results.horasSustentacao : -1; bv = typeof b.results.horasSustentacao === "number" ? b.results.horasSustentacao : -1; break;
        case "pctsustentacao":av = a.inputs.percentualSustentacao; bv = b.inputs.percentualSustentacao; break;
        case "margem":        av = a.inputs.margemPercentual; bv = b.inputs.margemPercentual; break;
        case "frequencia":    av = a.inputs.frequencia ?? ""; bv = b.inputs.frequencia ?? ""; break;
      }
      if (typeof av === "string") return sortDir === "asc" ? av.localeCompare(bv as string) : (bv as string).localeCompare(av);
      return sortDir === "asc" ? (av as number) - (bv as number) : (bv as number) - (av as number);
    });
  }, [enriched, sortCol, sortDir]);

  const exportCSV = () => {
    const items = enriched
      .filter((e) => selected.has(e.row.id) && e.row.type === "ai")
      .map(({ inputs, results }) => ({ inputs: inputs as AIInputs, results: results as AIResults }));
    exportAIBatchToCSV(items, `${selectedCliente || "Cliente"} - Dimensionamento Esforço LYNN.csv`);
  };

  // `inputs.custoMedioRPA` vem do `enriched` já com a margem aplicada (recorrenteComMargem).
  // Pra salvar, sempre usamos `custoRecorrente` (o valor bruto de Val. Recorrente/Mês) no
  // lugar, senão qualquer save nessa linha sobrescreve custo_medio_rpa com o valor com margem.
  const handleSustentacaoSave = async (row: any, inputs: any, custoRecorrente: number) => {
    const id = row.id;
    setSavingIds((prev) => new Set(prev).add(id));
    try {
      await apiUpdateEstimate(id, { ...inputs, custoMedioRPA: custoRecorrente, type: row.type });
      setAllEstimates((prev) =>
        prev.map((e) => e.id === id ? { ...e, percentual_sustentacao: inputs.percentualSustentacao } : e)
      );
      toast({ title: "Salvo", description: "% Sustentação atualizado." });
    } catch (err: any) {
      toast({ title: "Erro ao salvar", description: err.message ?? "Não foi possível salvar.", variant: "destructive" });
    } finally {
      setSavingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  const handleMargemSave = async (row: any, inputs: any, custoRecorrente: number) => {
    const id = row.id;
    setSavingIds((prev) => new Set(prev).add(id));
    try {
      await apiUpdateEstimate(id, { ...inputs, custoMedioRPA: custoRecorrente, type: row.type });
      setAllEstimates((prev) =>
        prev.map((e) => e.id === id ? { ...e, margem_percentual: inputs.margemPercentual } : e)
      );
      toast({ title: "Salvo", description: "Margem (%) atualizada." });
    } catch (err: any) {
      toast({ title: "Erro ao salvar", description: err.message ?? "Não foi possível salvar.", variant: "destructive" });
    } finally {
      setSavingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  const handleRecorrenteSave = async (row: any, inputs: any, custoRecorrente: number) => {
    const id = row.id;
    setSavingIds((prev) => new Set(prev).add(id));
    try {
      await apiUpdateEstimate(id, { ...inputs, custoMedioRPA: custoRecorrente, type: row.type });
      setAllEstimates((prev) =>
        prev.map((e) => e.id === id ? { ...e, custo_medio_rpa: custoRecorrente } : e)
      );
      toast({ title: "Salvo", description: "Valor recorrente atualizado com sucesso." });
    } catch (err: any) {
      toast({ title: "Erro ao salvar", description: err.message ?? "Não foi possível salvar.", variant: "destructive" });
    } finally {
      setSavingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  const handleMargemRecorrenteSave = async (row: any, inputs: any, custoRecorrente: number) => {
    const id = row.id;
    setSavingIds((prev) => new Set(prev).add(id));
    try {
      await apiUpdateEstimate(id, { ...inputs, custoMedioRPA: custoRecorrente, type: row.type });
      setAllEstimates((prev) =>
        prev.map((e) => e.id === id ? { ...e, margem_recorrente: inputs.margemRecorrente } : e)
      );
      toast({ title: "Salvo", description: "Margem recorrente (%) atualizada." });
    } catch (err: any) {
      toast({ title: "Erro ao salvar", description: err.message ?? "Não foi possível salvar.", variant: "destructive" });
    } finally {
      setSavingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  const handleImplantacaoSave = async (row: any, inputs: any, custoRecorrente: number) => {
    const id = row.id;
    setSavingIds((prev) => new Set(prev).add(id));
    try {
      await apiUpdateEstimate(id, { ...inputs, custoMedioRPA: custoRecorrente, type: row.type });
      setAllEstimates((prev) =>
        prev.map((e) => e.id === id ? { ...e, custo_implantacao: inputs.custoImplantacao } : e)
      );
      toast({ title: "Salvo", description: "Custo de implantação atualizado." });
    } catch (err: any) {
      toast({ title: "Erro ao salvar", description: err.message ?? "Não foi possível salvar.", variant: "destructive" });
    } finally {
      setSavingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  const columnDragSensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleColumnDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setColumnOrder((prev) => {
      const oldIndex = prev.indexOf(String(active.id));
      const newIndex = prev.indexOf(String(over.id));
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  const renderDetailBodyCell = (key: string, ctx: {
    row: any; inputs: any; results: any; horas: number; investment: number; roi: number;
    fteToBe: number; custoRecorrente: number; breakEvenDefault: number; recorrenteComMargem: number;
    isSaving: boolean; isOwner: boolean; displayVal: string;
  }) => {
    const { row, inputs, results, horas, investment, roi, fteToBe, custoRecorrente, breakEvenDefault, recorrenteComMargem, isSaving, isOwner, displayVal } = ctx;
    switch (key) {
      case "tipo":
        return (
          <td key={key} className="py-2 pr-4">
            <Badge variant="secondary" className="text-[10px] font-display">{row.type === "ai" ? "IA" : "RPA"}</Badge>
          </td>
        );
      case "frequencia":
        return (
          <td key={key} className="py-2 pr-4 whitespace-nowrap">
            {FREQUENCIA_OPTIONS.find(f => f.value === inputs.frequencia)?.label || inputs.frequencia || "—"}
          </td>
        );
      case "volume":
        return <td key={key} className="py-2 pr-4 text-right">{inputs.volumeTransacoes > 0 ? inputs.volumeTransacoes.toLocaleString("pt-BR") : "—"}</td>;
      case "tempoMedio":
        return <td key={key} className="py-2 pr-4 text-right">{inputs.tempoMedioTransacao > 0 ? `${inputs.tempoMedioTransacao} min` : "—"}</td>;
      case "horas":
        return <td key={key} className="py-2 pr-4 text-right">{fmt(horas)}h</td>;
      case "sustentacao":
        return (
          <td key={key} className="py-2 pr-4 text-right">
            {typeof results.horasSustentacao === "number" ? `${results.horasSustentacao}h` : "—"}
          </td>
        );
      case "pctsustentacao":
        return (
          <td key={key} className="py-2 pr-4 text-right">
            <div className="flex items-center justify-end gap-1">
              {isSaving && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />}
              <input
                type="number"
                min={0}
                step={0.1}
                disabled={!isOwner || isSaving}
                value={sustentacaoDisplay[row.id] ?? String(inputs.percentualSustentacao)}
                onChange={(e) => setSustentacaoDisplay((prev) => ({ ...prev, [row.id]: e.target.value }))}
                onBlur={() => handleSustentacaoSave(row, inputs, custoRecorrente)}
                title={isOwner ? "Editar % de sustentação" : "Apenas o criador pode editar"}
                className={`w-16 bg-muted border border-border rounded px-2 py-1 text-xs text-right font-mono tabular-nums focus:border-primary focus:outline-none transition-colors ${isOwner ? "cursor-text" : "cursor-not-allowed opacity-60"}`}
              />
              <span className="text-[10px]">%</span>
            </div>
          </td>
        );
      case "margem":
        return (
          <td key={key} className="py-2 pr-4 text-right">
            <div className="flex items-center justify-end gap-1">
              {isSaving && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />}
              <input
                type="number"
                min={0}
                step={0.1}
                disabled={!isOwner || isSaving}
                value={margemDisplay[row.id] ?? String(inputs.margemPercentual)}
                onChange={(e) => setMargemDisplay((prev) => ({ ...prev, [row.id]: e.target.value }))}
                onBlur={() => handleMargemSave(row, inputs, custoRecorrente)}
                title={isOwner ? "Editar margem (%)" : "Apenas o criador pode editar"}
                className={`w-16 bg-muted border border-border rounded px-2 py-1 text-xs text-right font-mono tabular-nums focus:border-primary focus:outline-none transition-colors ${isOwner ? "cursor-text" : "cursor-not-allowed opacity-60"}`}
              />
              <span className="text-[10px]">%</span>
            </div>
          </td>
        );
      case "recorrente":
        return (
          <td key={key} className="py-2 pr-4 text-right">
            <div className="flex items-center justify-end gap-1">
              {isSaving && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />}
              <input
                type="number"
                min={0}
                disabled={!isOwner || isSaving}
                value={displayVal}
                onChange={(e) => setRecorrenteDisplay((prev) => ({ ...prev, [row.id]: e.target.value }))}
                onBlur={() => handleRecorrenteSave(row, inputs, custoRecorrente)}
                title={isOwner ? "Editar valor recorrente mensal" : "Apenas o criador pode editar"}
                className={`w-28 bg-muted border border-border rounded px-2 py-1 text-xs text-right font-mono tabular-nums focus:border-primary focus:outline-none transition-colors ${isOwner ? "cursor-text" : "cursor-not-allowed opacity-60"}`}
              />
            </div>
          </td>
        );
      case "margemrecorrente":
        return (
          <td key={key} className="py-2 pr-4 text-right">
            <div className="flex items-center justify-end gap-1">
              {isSaving && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />}
              <input
                type="number"
                min={0}
                step={0.1}
                disabled={!isOwner || isSaving}
                value={margemRecorrenteDisplay[row.id] ?? String(inputs.margemRecorrente)}
                onChange={(e) => setMargemRecorrenteDisplay((prev) => ({ ...prev, [row.id]: e.target.value }))}
                onBlur={() => handleMargemRecorrenteSave(row, inputs, custoRecorrente)}
                title={isOwner ? "Editar margem recorrente (%)" : "Apenas o criador pode editar"}
                className={`w-16 bg-muted border border-border rounded px-2 py-1 text-xs text-right font-mono tabular-nums focus:border-primary focus:outline-none transition-colors ${isOwner ? "cursor-text" : "cursor-not-allowed opacity-60"}`}
              />
              <span className="text-[10px]">%</span>
            </div>
          </td>
        );
      case "recorrentecommargem":
        return (
          <td key={key} className="py-2 pr-4 text-right" title="Recorrente com margem = Val. Recorrente/Mês × (1 + Margem recorrente)">
            {fmtR(recorrenteComMargem)}
          </td>
        );
      case "anual":
        return <td key={key} className="py-2 pr-4 text-right">{fmtR(investment)}</td>;
      case "retorno":
        return <td key={key} className="py-2 pr-4 text-right text-green-400">{fmtR(results.beneficiosAnuais)}</td>;
      case "roi":
        return (
          <td key={key} className="py-2 pr-4 text-right font-semibold" style={{ color: paybackColor(results.paybackEstimado) }}>
            {fmtPct(roi)}
          </td>
        );
      case "payback":
        return (
          <td key={key} className="py-2 pr-4 text-right">
            <span className="font-semibold" style={{ color: paybackColor(results.paybackEstimado) }}>
              {results.paybackEstimado.toFixed(1)}m
            </span>
          </td>
        );
      case "breakeven":
        return (
          <td key={key} className="py-2 pr-4 text-right" title="Break Even estimado (calculado automaticamente)">
            {fmtR(breakEvenDefault)}
          </td>
        );
      case "fteasis":
        return <td key={key} className="py-2 pr-4 text-right">{results.fteInvestido.toFixed(2)}</td>;
      case "ftetobe":
        return <td key={key} className="py-2 pr-4 text-right">{fteToBe.toFixed(2)}</td>;
      case "retrabalho":
        return <td key={key} className="py-2 pr-4 text-right">{fmtR(results.custoRetrabalho)}</td>;
      case "implantacao":
        return (
          <td key={key} className="py-2 text-right">
            <div className="flex items-center justify-end gap-1">
              {isSaving && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />}
              <span className="text-[10px]">R$</span>
              <input
                type="text"
                inputMode="numeric"
                disabled={!isOwner || isSaving}
                value={implantacaoDisplay[row.id] ?? (inputs.custoImplantacao > 0 ? inputs.custoImplantacao.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '')}
                onChange={(e) => {
                  const raw = e.target.value.replace(/\D/g, '');
                  const num = raw ? Number(raw) / 100 : 0;
                  setImplantacaoDisplay((prev) => ({ ...prev, [row.id]: num > 0 ? num.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '' }));
                }}
                onBlur={() => handleImplantacaoSave(row, inputs, custoRecorrente)}
                title={isOwner ? "Editar custo de implantação" : "Apenas o criador pode editar"}
                placeholder="0,00"
                className={`w-28 bg-muted border border-border rounded px-2 py-1 text-xs text-right font-mono tabular-nums focus:border-primary focus:outline-none transition-colors ${isOwner ? "cursor-text" : "cursor-not-allowed opacity-60"}`}
              />
            </div>
          </td>
        );
      default:
        return <td key={key} className="py-2 pr-4" />;
    }
  };

  const renderDetailFooterCell = (key: string) => {
    switch (key) {
      case "tipo": return <td key={key} className="py-2 pr-4" />;
      case "frequencia": return <td key={key} className="py-2 pr-4 text-muted-foreground">—</td>;
      case "volume": return <td key={key} className="py-2 pr-4 text-right text-muted-foreground">—</td>;
      case "tempoMedio": return <td key={key} className="py-2 pr-4 text-right text-muted-foreground">—</td>;
      case "horas": return <td key={key} className="py-2 pr-4 text-right">{fmt(agg.totalHoras)}h</td>;
      case "sustentacao": return <td key={key} className="py-2 pr-4 text-right">{fmt(agg.totalSustentacao)}h</td>;
      case "pctsustentacao":
        return <td key={key} className="py-2 pr-4 text-right text-muted-foreground">{agg.avgPctSustentacao.toFixed(1)}% <span className="text-[10px] font-normal">(média)</span></td>;
      case "margem":
        return <td key={key} className="py-2 pr-4 text-right text-muted-foreground">{agg.avgMargem.toFixed(1)}% <span className="text-[10px] font-normal">(média)</span></td>;
      case "recorrente": return <td key={key} className="py-2 pr-4 text-right">{fmtR(agg.totalRecorrente)}</td>;
      case "margemrecorrente":
        return <td key={key} className="py-2 pr-4 text-right text-muted-foreground">{agg.avgMargemRecorrente.toFixed(1)}% <span className="text-[10px] font-normal">(média)</span></td>;
      case "recorrentecommargem": return <td key={key} className="py-2 pr-4 text-right">{fmtR(agg.totalRecorrenteComMargem)}</td>;
      case "anual": return <td key={key} className="py-2 pr-4 text-right">{fmtR(agg.totalInvestment)}</td>;
      case "retorno": return <td key={key} className="py-2 pr-4 text-right text-green-400">{fmtR(agg.totalAnual)}</td>;
      case "roi": return <td key={key} className="py-2 pr-4 text-right" style={{ color: paybackColor(agg.avgPayback) }}>{fmtPct(agg.roiTotal)}</td>;
      case "payback": return <td key={key} className="py-2 pr-4 text-right">{agg.avgPayback.toFixed(1)}m</td>;
      case "breakeven":
        return <td key={key} className="py-2 pr-4 text-right text-muted-foreground">{fmtR(agg.avgBreakEven)} <span className="text-[10px] font-normal">(média)</span></td>;
      case "fteasis": return <td key={key} className="py-2 pr-4 text-right">{agg.totalFteAsIs.toFixed(2)}</td>;
      case "ftetobe": return <td key={key} className="py-2 pr-4 text-right">{agg.totalFteToBe.toFixed(2)}</td>;
      case "retrabalho": return <td key={key} className="py-2 pr-4 text-right">{fmtR(agg.totalRetrabalho)}</td>;
      case "implantacao": return <td key={key} className="py-2 text-right">{fmtR(agg.totalImplantacao)}</td>;
      default: return <td key={key} className="py-2 pr-4" />;
    }
  };

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto w-full px-4 py-10 space-y-8">
        {/* Header */}
        <div className="space-y-1 text-center">
          <div className="flex items-center justify-center gap-2 text-primary">
            <h1 className="text-xl font-display font-bold glow-text">Análise por Cliente</h1>
          </div>
          <p className="text-sm text-muted-foreground">Visão consolidada de todas as automações vinculadas ao cliente selecionado.</p>
        </div>

        {/* Client selector */}
        {loading ? (
          <div className="space-y-6">
            <div className="flex flex-col items-center gap-2">
              <Skeleton className="h-3 w-16 rounded" />
              <Skeleton className="h-9 w-full max-w-sm rounded-md" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-lg" />
              ))}
            </div>
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center">
            <label className="text-xs font-display uppercase tracking-widest mb-2 block">Cliente</label>
            <div className="w-full max-w-sm">
              <ClientComboboxField
                value={selectedCliente}
                onChange={(_id, name) => setSelectedCliente(name)}
              />
            </div>
          </div>
        )}

        {!loading && selectedCliente && clienteEstimates.length === 0 && (
          <div className="glass-card p-12 text-center">
            <p className="font-display text-sm">Nenhuma estimativa encontrada para este cliente.</p>
          </div>
        )}

        {!loading && selectedCliente && enriched.length > 0 && (
          <div className="space-y-8">
            {/* Automation flags */}
            <div className="glass-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-foreground/80">
                  Automações — selecione as que deseja considerar
                </h2>
                <Button variant="ghost" size="sm" onClick={toggleAll} className="text-xs font-display">
                  {selected.size === clienteEstimates.length ? "Desmarcar todos" : "Selecionar todos"}
                </Button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {enriched.map(({ row, results }) => {
                  const isSelected = selected.has(row.id);
                  const color = paybackColor(results.paybackEstimado);
                  return (
                    <button
                      key={row.id}
                      onClick={() => {
                        setSelected((prev) => {
                          const next = new Set(prev);
                          isSelected ? next.delete(row.id) : next.add(row.id);
                          return next;
                        });
                      }}
                      className={`flex items-center gap-2.5 p-3 rounded-lg border text-left transition-all ${
                        isSelected ? "border-primary/40 bg-primary/5" : "border-border bg-muted/30 opacity-50"
                      }`}
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-primary shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-foreground truncate">{row.nome}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Badge variant="secondary" className="text-[10px] px-1 py-0 font-display">
                            {row.type === "ai" ? "IA" : "RPA"}
                          </Badge>
                          <span className="text-[10px] font-semibold" style={{ color }}>
                            {paybackLabel(results.paybackEstimado)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Summary KPIs */}
            {agg.count > 0 && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  <StatCard
                    icon={<BarChart3 className="w-4 h-4" />}
                    label="Automações selecionadas"
                    value={String(agg.count)}
                    sub={`de ${enriched.length} total`}
                  />
                  <StatCard
                    icon={<Clock className="w-4 h-4" />}
                    label="Total de Horas"
                    value={`${fmt(agg.totalHoras)}h`}
                    sub={`Recorrência anual: ${fmtR(agg.totalInvestment)}`}
                  />
                  <StatCard
                    icon={<TrendingUp className="w-4 h-4" />}
                    label="ROI Total"
                    value={fmtPct(agg.roiTotal)}
                    sub={`Payback médio: ${agg.avgPayback.toFixed(1)} meses`}
                  />
                  <StatCard
                    icon={<DollarSign className="w-4 h-4" />}
                    label="Retorno Anual"
                    value={fmtR(agg.totalAnual)}
                    sub={`Mensal: ${fmtR(agg.totalMensal)}`}
                  />
                  <StatCard
                    icon={<Users className="w-4 h-4" />}
                    label="FTE As Is"
                    value={agg.totalFteAsIs.toFixed(2)}
                    sub="Total de FTE atual"
                  />
                  <StatCard
                    icon={<Users className="w-4 h-4" />}
                    label="FTE To Be"
                    value={agg.totalFteToBe.toFixed(2)}
                    sub={`Redução: ${(agg.totalFteAsIs - agg.totalFteToBe).toFixed(2)} FTE`}
                  />
                  <StatCard
                    icon={<AlertTriangle className="w-4 h-4" />}
                    label="Custo de Retrabalho"
                    value={fmtR(agg.totalRetrabalho)}
                    sub="Total eliminável com automação"
                  />
                  <StatCard
                    icon={<TrendingUp className="w-4 h-4" />}
                    label="Retorno em 3 anos"
                    value={fmtR(agg.totalAnual * 3)}
                    sub="Benefícios - Investimento"
                  />
                </div>

                {/* Prioritization chart */}
                <div className="glass-card p-5 space-y-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    <BarChart3 className="w-4 h-4 text-primary" />
                    <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-foreground/80">
                      Mapa de Priorização
                    </h2>
                    <div className="ml-auto flex items-center gap-4 text-xs flex-wrap">
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" />{"< 12 meses"}</span>
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-yellow-500 inline-block" />12–24 meses</span>
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />{"> 24 meses"}</span>
                    </div>
                  </div>
                  <p className="text-xs flex items-center gap-1">
                    <Info className="w-3 h-3" />
                    Eixo X: Esforço em horas · Eixo Y: Retorno anual estimado (R$) · Tamanho: proporcional às horas
                  </p>
                  <div className="flex flex-col lg:flex-row gap-4">
                    <div className="flex-1 min-w-0">
                      <ResponsiveContainer width="100%" height={380}>
                        <ScatterChart margin={{ top: 24, right: 24, bottom: 40, left: 16 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                          <XAxis
                            type="number" dataKey="x" name="Esforço (h)"
                            tickFormatter={(v) => `${v}h`}
                            label={{ value: "Esforço (horas)", position: "insideBottom", offset: -20, fill: "#94a3b8", fontSize: 11 }}
                            stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }}
                          />
                          <YAxis
                            type="number" dataKey="y" name="Retorno Anual (R$)"
                            tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                            width={72}
                            stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }}
                          />
                          <Tooltip content={<CustomTooltip />} />
                          <Scatter data={chartData} shape={<CustomDot data={chartData} selectedIdx={selectedLegendIdx} />}>
                            {chartData.map((entry, i) => (
                              <Cell key={i} fill={entry.color} />
                            ))}
                          </Scatter>
                        </ScatterChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Legenda numerada */}
                    <div className="lg:w-72 shrink-0 lg:max-h-[380px] lg:overflow-y-auto space-y-1 lg:pl-1">
                      {chartData.map((d, i) => {
                        const isSelected = selectedLegendIdx === i;
                        const isDimmed = selectedLegendIdx !== null && !isSelected;
                        return (
                          <div
                            key={i}
                            className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
                              isSelected ? "bg-primary/10 ring-1 ring-primary/40" : "bg-muted/30 hover:bg-muted/60"
                            }`}
                            onClick={() => setSelectedLegendIdx((prev) => (prev === i ? null : i))}
                            onMouseEnter={(e) => setLegendHover({ d, x: e.clientX, y: e.clientY })}
                            onMouseMove={(e) => setLegendHover({ d, x: e.clientX, y: e.clientY })}
                            onMouseLeave={() => setLegendHover(null)}
                          >
                            <span
                              className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-slate-900 shrink-0 transition-opacity"
                              style={{ backgroundColor: d.color, opacity: isDimmed ? 0.35 : 1 }}
                            >
                              {i + 1}
                            </span>
                            <span className={`truncate transition-colors ${isDimmed ? "text-foreground/40" : "text-foreground/90"}`}>{d.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {legendHover && (
                  <div
                    className="fixed z-[100] pointer-events-none"
                    style={{ left: legendHover.x + 14, top: legendHover.y + 14 }}
                  >
                    <ChartPointTooltipBody d={legendHover.d} />
                  </div>
                )}

                {/* Detail table */}
                <div className="glass-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-foreground/80">
                      Detalhamento por Automação
                    </h2>
                    <div className="flex items-center gap-2">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="font-display text-xs h-7 px-2.5 text-muted-foreground">
                            <Columns3 className="w-3.5 h-3.5 mr-1" />
                            Colunas
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
                          <DropdownMenuLabel className="text-xs">Mostrar/ocultar colunas</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {DETAIL_COLUMN_DEFS.map((def) => (
                            <DropdownMenuCheckboxItem
                              key={def.key}
                              checked={!hiddenColumns.has(def.key)}
                              onCheckedChange={() => toggleColumnVisibility(def.key)}
                              onSelect={(e) => e.preventDefault()}
                              className="text-xs"
                            >
                              {def.label}
                            </DropdownMenuCheckboxItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => setHiddenColumns(new Set())} className="text-xs">
                            Mostrar todas
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <Button variant="ghost" size="sm" onClick={() => setColumnOrder(DEFAULT_DETAIL_COLUMN_ORDER)} className="font-display text-xs h-7 px-2.5 text-muted-foreground">
                        <RotateCcw className="w-3.5 h-3.5 mr-1" />
                        Restaurar ordem
                      </Button>
                      <Button variant="outline" size="sm" onClick={exportCSV} className="font-display text-xs h-7 px-2.5">
                        <Download className="w-3.5 h-3.5 mr-1" />
                        Exportar CSV
                      </Button>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground -mt-1">
                    Arraste <GripVertical className="inline w-3 h-3" /> no cabeçalho para reordenar as colunas. Use "Colunas" para ocultar/reexibir campos.
                  </p>
                  <div className="overflow-x-auto">
                    <table className="min-w-max w-full text-xs border-separate border-spacing-0">
                      <thead>
                        <tr className="border-b border-border font-display uppercase tracking-wider">
                          <th
                            className="py-2 pr-4 text-left cursor-pointer select-none hover:text-foreground transition-colors sticky left-0 z-10 bg-card border-r border-border whitespace-nowrap"
                            onClick={() => handleSort("nome")}
                          >
                            <span className="inline-flex items-center gap-1">
                              Nome
                              {sortCol === "nome"
                                ? (sortDir === "asc" ? <ArrowUp className="w-3 h-3 shrink-0" /> : <ArrowDown className="w-3 h-3 shrink-0" />)
                                : <ArrowUpDown className="w-3 h-3 shrink-0" />
                              }
                            </span>
                          </th>
                          <DndContext sensors={columnDragSensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
                            <SortableContext items={visibleColumnOrder} strategy={horizontalListSortingStrategy}>
                              {visibleColumnOrder.map((key) => {
                                const def = DETAIL_COLUMN_DEFS.find((c) => c.key === key);
                                if (!def) return null;
                                return (
                                  <SortableColumnHeader
                                    key={key}
                                    id={key}
                                    label={def.label}
                                    align={def.align}
                                    sortCol={sortCol}
                                    sortDir={sortDir}
                                    onSort={handleSort}
                                  />
                                );
                              })}
                            </SortableContext>
                          </DndContext>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedEnriched.map(({ row, inputs, results, horas, investment, roi, fteToBe, custoRecorrente, breakEvenDefault, recorrenteComMargem }) => {
                          const isSelected = selected.has(row.id);
                          const isSaving = savingIds.has(row.id);
                          const isOwner = row.created_by === user?.id || isAdmin;
                          const displayVal = recorrenteDisplay[row.id] ?? String(row.custo_medio_rpa ?? 0);
                          const ctx = { row, inputs, results, horas, investment, roi, fteToBe, custoRecorrente, breakEvenDefault, recorrenteComMargem, isSaving, isOwner, displayVal };
                          return (
                            <tr
                              key={row.id}
                              className={`border-b border-border/50 transition-opacity ${isSelected ? "" : "opacity-30"}`}
                            >
                              <td className="py-2 pr-4 font-semibold text-foreground whitespace-nowrap sticky left-0 z-10 bg-card border-r border-border">{row.nome}</td>
                              {visibleColumnOrder.map((key) => renderDetailBodyCell(key, ctx))}
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-border font-bold text-foreground">
                          <td className="py-2 pr-4 sticky left-0 z-10 bg-card border-r border-border whitespace-nowrap">Total selecionados</td>
                          {visibleColumnOrder.map((key) => renderDetailFooterCell(key))}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Passo a passo */}
                <div className="glass-card p-5 space-y-3">
                  <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-foreground/80">
                    Passo a Passo dos Processos
                  </h2>
                  <div className="space-y-3">
                    {enriched
                      .filter((e) => selected.has(e.row.id) && e.inputs.passoAPasso)
                      .map(({ row, inputs }) => (
                        <Collapsible key={row.id}>
                          <CollapsibleTrigger className="flex items-center justify-between w-full text-left p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary" className="text-[10px] font-display">
                                {row.type === "ai" ? "IA" : "RPA"}
                              </Badge>
                              <span className="text-sm font-semibold text-foreground">{row.nome}</span>
                            </div>
                            <ChevronDown className="w-4 h-4 text-muted-foreground" />
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className="p-3 pt-2 text-xs whitespace-pre-wrap border border-border/50 rounded-b-lg bg-muted/20">
                              {inputs.passoAPasso}
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      ))}
                  </div>
                </div>

                {/* Observações */}
                {enriched.some((e) => selected.has(e.row.id) && e.inputs.comentarios) && (
                  <div className="glass-card p-5 space-y-3">
                    <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-foreground/80">
                      Observações
                    </h2>
                    <div className="space-y-3">
                      {enriched
                        .filter((e) => selected.has(e.row.id) && e.inputs.comentarios)
                        .map(({ row, inputs }) => (
                          <Collapsible key={row.id}>
                            <CollapsibleTrigger className="flex items-center justify-between w-full text-left p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                              <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="text-[10px] font-display">
                                  {row.type === "ai" ? "IA" : "RPA"}
                                </Badge>
                                <span className="text-sm font-semibold text-foreground">{row.nome}</span>
                              </div>
                              <ChevronDown className="w-4 h-4 text-muted-foreground" />
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                              <div className="p-3 pt-2 text-xs whitespace-pre-wrap border border-border/50 rounded-b-lg bg-muted/20">
                                {inputs.comentarios}
                              </div>
                            </CollapsibleContent>
                          </Collapsible>
                        ))}
                    </div>
                  </div>
                )}

                {/* Anotações executivas */}
                <CommentsPanel
                  clientName={selectedCliente}
                  currentUserId={user?.id ?? ''}
                  isAdmin={isAdmin}
                  canWrite={canWrite}
                  canDelete={canDelete}
                />
              </>
            )}

            {agg.count === 0 && (
              <div className="glass-card p-12 text-center">
                <p className="font-display text-sm">Nenhuma automação selecionada. Marque ao menos uma para ver a análise.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default ClientAnalysis;
