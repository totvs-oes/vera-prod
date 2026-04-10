import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import PptxGenJS from "pptxgenjs";
import {
  Building2, TrendingUp, Clock, DollarSign, Users, AlertTriangle,
  BarChart3, CheckSquare, Square, ChevronDown, Info, Download, Loader2,
} from "lucide-react";
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine, Legend,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import AppHeader from "@/components/AppHeader";
import { apiGetEstimates, apiUpdateEstimate } from "@/lib/api";
import { calculateRPA } from "@/lib/rpa-calculator";
import { calculateAI } from "@/lib/ai-calculator";
import { useAuth } from "@/context/AuthContext";
import { toast } from "@/hooks/use-toast";

// ── helpers ──────────────────────────────────────────────────────────────────

function dbRowToInputs(row: any): any {
  const isAI = row.type === "ai";
  const base = {
    cliente: row.cliente ?? "", area: row.area ?? "", responsavel: row.responsavel ?? "",
    sistemasUtilizados: row.sistemas_utilizados ?? "", passoAPasso: row.passo_a_passo ?? "",
    linkEspecificacao: row.link_especificacao ?? "", entradaDados: row.entrada_dados ?? "",
    frequencia: row.frequencia ?? "",
    volumeTransacoes: Number(row.volume_transacoes ?? 0),
    tempoMedioTransacao: Number(row.tempo_medio_transacao ?? 0),
    qtdColaboradores: Number(row.qtd_colaboradores ?? 0),
    custoTotalMensal: Number(row.custo_total_mensal ?? 0),
    cargaHorariaDiaria: Number(row.carga_horaria_diaria ?? 0),
    mediaDiasMes: Number(row.media_dias_mes ?? 0),
    mediaErrosHumanos: Number(row.media_erros_humanos ?? 0),
    qtdEtapas: row.qtd_etapas ?? "", dificuldadeDecisoes: row.dificuldade_decisoes ?? "",
    mediaCasosIncompletos: Number(row.media_casos_incompletos ?? 0),
    qtdAplicacoes: row.qtd_aplicacoes ?? "",
    percentualDigital: Number(row.percentual_digital ?? 0),
    dadosEscaneados: row.dados_escaneados ?? "",
    documentacao: Number(row.documentacao ?? 0), homologacao: Number(row.homologacao ?? 0),
    operacaoAssistida: Number(row.operacao_assistida ?? 0), acrescimoHoras: Number(row.acrescimo_horas ?? 0),
    margemPercentual: Number(row.margem_percentual ?? 15),
    percentualSustentacao: Number(row.percentual_sustentacao ?? 5),
    custoMedioRPA: Number(row.custo_medio_rpa ?? 200), comentarios: row.comentarios ?? "",
  };
  if (isAI) {
    return {
      ...base, nomeAgente: row.nome ?? "", padraoERP: row.padrao_erp ?? "",
      nivelRaciocinio: row.nivel_raciocinio ?? "", estabilidadeProcesso: row.estabilidade_processo ?? "",
      estabilidadeSistemas: row.estabilidade_sistemas ?? "", autenticacaoAvancada: row.autenticacao_avancada ?? "",
      aprendizadoContinuo: row.aprendizado_continuo ?? "", apisIntegrados: row.apis_integrados ?? "",
      percentualNaoEstruturado: row.percentual_nao_estruturado ?? "",
    };
  }
  return {
    ...base, nomeAutomacao: row.nome ?? "", decisaoRegras: row.decisao_regras ?? "",
    mudancaProcesso: row.mudanca_processo ?? "", mudancaSistema: row.mudanca_sistema ?? "",
    captcha: row.captcha ?? "", picosProcesso: row.picos_processo ?? "",
    citrixVDI: row.citrix_vdi ?? "", tiposAcoes: row.tipos_acoes ?? [],
    percentualEstruturado: row.percentual_estruturado ?? "",
  };
}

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

// ── custom scatter dot with label ────────────────────────────────────────────

const CustomDot = (props: any) => {
  const { cx, cy, payload } = props;
  return (
    <g>
      <circle cx={cx} cy={cy} r={payload.r} fill={payload.color} fillOpacity={0.85} stroke="#fff" strokeWidth={1.5} />
      <text x={cx} y={cy - payload.r - 4} textAnchor="middle" fill="#e2e8f0" fontSize={10} fontFamily="sans-serif">
        {payload.label.length > 18 ? payload.label.slice(0, 16) + "…" : payload.label}
      </text>
    </g>
  );
};

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="glass-card p-3 text-xs space-y-1 min-w-[180px]">
      <p className="font-display font-semibold text-foreground">{d.label}</p>
      <p className="text-muted-foreground">{d.type === "ai" ? "LYNN - IA" : "RPA"}</p>
      <p>Esforço: <span className="text-foreground font-semibold">{d.x}h</span></p>
      <p>Retorno Anual: <span className="text-foreground font-semibold">{fmtR(d.y)}</span></p>
      <p>Payback: <span className="font-semibold" style={{ color: d.color }}>{d.payback.toFixed(1)} meses</span></p>
      <p>Horas: <span className="text-foreground font-semibold">{typeof d.horas === "number" ? `${d.horas.toFixed(0)}h` : d.horas}</span></p>
    </div>
  );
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

// ── page ──────────────────────────────────────────────────────────────────────

const ClientAnalysis = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [allEstimates, setAllEstimates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCliente, setSelectedCliente] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [recorrenteDisplay, setRecorrenteDisplay] = useState<Record<string, string>>({});
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const chartRef = useRef<HTMLDivElement>(null);

  const exportChart = () => {
    const container = chartRef.current;
    if (!container) return;
    const svg = container.querySelector("svg");
    if (!svg) return;

    const svgClone = svg.cloneNode(true) as SVGElement;
    const { width, height } = svg.getBoundingClientRect();

    const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    bg.setAttribute("width", String(width));
    bg.setAttribute("height", String(height));
    bg.setAttribute("fill", "#0f172a");
    svgClone.insertBefore(bg, svgClone.firstChild);
    svgClone.setAttribute("width", String(width));
    svgClone.setAttribute("height", String(height));

    const svgData = new XMLSerializer().serializeToString(svgClone);
    const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext("2d")!;
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);

      const pngBase64 = canvas.toDataURL("image/png").split(",")[1];

      // Slide 16:9 — dimensões em polegadas (10 × 5.625)
      const SLIDE_W = 10;
      const SLIDE_H = 5.625;

      const pptx = new PptxGenJS();
      pptx.layout = "LAYOUT_WIDE";

      const slide = pptx.addSlide();

      // Fundo escuro
      slide.background = { color: "0f172a" };

      // Título
      slide.addText(`Mapa de Priorização — ${selectedCliente || "Cliente"}`, {
        x: 0.4, y: 0.2, w: SLIDE_W - 0.8, h: 0.45,
        fontSize: 18, bold: true, color: "a78bfa",
        fontFace: "Segoe UI",
      });

      // Legenda de cores
      const legendY = 0.72;
      const dots: { color: string; label: string }[] = [
        { color: "22c55e", label: "< 12 meses" },
        { color: "eab308", label: "12–24 meses" },
        { color: "ef4444", label: "> 24 meses" },
      ];
      dots.forEach(({ color, label }, i) => {
        const x = 0.4 + i * 2.2;
        slide.addShape(pptx.ShapeType.ellipse, { x, y: legendY, w: 0.14, h: 0.14, fill: { color }, line: { color } });
        slide.addText(label, { x: x + 0.2, y: legendY - 0.01, w: 1.8, h: 0.18, fontSize: 9, color: "94a3b8", fontFace: "Segoe UI" });
      });

      // Gráfico como imagem
      const imgW = SLIDE_W - 0.8;
      const imgH = imgW * (height / width);
      const imgY = legendY + 0.3;
      slide.addImage({ data: `image/png;base64,${pngBase64}`, x: 0.4, y: imgY, w: imgW, h: imgH });

      pptx.writeFile({ fileName: `${selectedCliente || "Cliente"} - Apresentação Arquitetura.pptx` });
    };
    img.src = url;
  };

  useEffect(() => {
    apiGetEstimates()
      .then((data) => {
        setAllEstimates(data);
      })
      .catch(() => toast({ title: "Erro", description: "Não foi possível carregar as estimativas.", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, []);

  const clienteOptions = useMemo(() => {
    const unique = new Set(allEstimates.map((e) => e.cliente).filter(Boolean));
    return Array.from(unique).sort();
  }, [allEstimates]);

  const clienteEstimates = useMemo(() => {
    if (!selectedCliente) return [];
    return allEstimates.filter((e) => e.cliente === selectedCliente);
  }, [allEstimates, selectedCliente]);

  // initialize all selected when client changes
  useEffect(() => {
    setSelected(new Set(clienteEstimates.map((e) => e.id)));
  }, [clienteEstimates]);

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
      const modifiedInputs = { ...inputs, custoMedioRPA: custoRecorrente };
      const results = row.type === "ai" ? calculateAI(modifiedInputs) : calculateRPA(modifiedInputs);
      const horas = typeof results.propostaHoras === "number" ? results.propostaHoras : 0;
      const investimentoAnual = custoRecorrente * 12;
      const roi = investimentoAnual > 0 ? ((results.beneficiosAnuais - investimentoAnual) / investimentoAnual) * 100 : 0;
      const fteToBe = results.fteInvestido * (1 - results.percentualAutomacao);
      return { row, inputs: modifiedInputs, results, horas, investment: investimentoAnual, roi, fteToBe, custoRecorrente };
    });
  }, [clienteEstimates, recorrenteDisplay]);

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
    return { totalHoras, totalInvestment, totalAnual, totalMensal, totalFteAsIs, totalFteToBe, totalRetrabalho, roiTotal, avgPayback, count: items.length };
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
          r,
        };
      });
  }, [enriched, selected]);

  const handleRecorrenteSave = async (row: any, inputs: any) => {
    const id = row.id;
    setSavingIds((prev) => new Set(prev).add(id));
    try {
      await apiUpdateEstimate(id, { ...inputs, type: row.type });
      setAllEstimates((prev) =>
        prev.map((e) => e.id === id ? { ...e, custo_medio_rpa: inputs.custoMedioRPA } : e)
      );
      toast({ title: "Salvo", description: "Valor recorrente atualizado com sucesso." });
    } catch (err: any) {
      toast({ title: "Erro ao salvar", description: err.message ?? "Não foi possível salvar.", variant: "destructive" });
    } finally {
      setSavingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  return (
    <div className="min-h-screen grid-bg flex flex-col">
      <AppHeader title="Análise por Cliente" />

      <div className="max-w-7xl mx-auto w-full px-4 py-10 space-y-8 flex-1">
        {/* Header */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-primary">
            <Building2 className="w-5 h-5" />
            <h1 className="text-2xl font-display font-bold tracking-tight">Análise por Cliente</h1>
          </div>
          <p className="text-sm text-muted-foreground">Visão consolidada de todas as automações vinculadas ao cliente selecionado.</p>
        </div>

        {/* Client selector */}
        <div className="flex flex-col items-center text-center">
          <label className="text-xs font-display uppercase tracking-widest text-muted-foreground mb-2 block">Cliente</label>
          <div className="w-full max-w-sm">
            <Select value={selectedCliente} onValueChange={setSelectedCliente} disabled={loading}>
              <SelectTrigger className="bg-muted border-border">
                <SelectValue placeholder={loading ? "Carregando..." : "Selecione o cliente..."} />
              </SelectTrigger>
              <SelectContent>
                {clienteOptions.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {selectedCliente && clienteEstimates.length === 0 && (
          <div className="glass-card p-12 text-center">
            <p className="text-muted-foreground font-display text-sm">Nenhuma estimativa encontrada para este cliente.</p>
          </div>
        )}

        {selectedCliente && enriched.length > 0 && (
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
                        <Square className="w-4 h-4 text-muted-foreground shrink-0" />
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
                    value={fmtR(agg.totalAnual * 3 - agg.totalInvestment)}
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
                    <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" />{"< 12 meses"}</span>
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-yellow-500 inline-block" />12–24 meses</span>
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />{"> 24 meses"}</span>
                      <Button variant="outline" size="sm" onClick={exportChart} className="font-display text-xs h-7 px-2.5">
                        <Download className="w-3.5 h-3.5 mr-1" />
                        Exportar
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Info className="w-3 h-3" />
                    Eixo X: Esforço em horas · Eixo Y: Retorno anual estimado (R$) · Tamanho: proporcional às horas
                  </p>
                  <div ref={chartRef}>
                  <ResponsiveContainer width="100%" height={380}>
                    <ScatterChart margin={{ top: 24, right: 24, bottom: 24, left: 24 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis
                        type="number" dataKey="x" name="Esforço (h)"
                        tickFormatter={(v) => `${v}h`}
                        label={{ value: "Esforço (horas)", position: "insideBottom", offset: -12, fill: "#94a3b8", fontSize: 11 }}
                        stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }}
                      />
                      <YAxis
                        type="number" dataKey="y" name="Retorno Anual (R$)"
                        tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                        label={{ value: "Retorno Anual (R$)", angle: -90, position: "insideLeft", offset: 10, fill: "#94a3b8", fontSize: 11 }}
                        stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Scatter data={chartData} shape={<CustomDot />}>
                        {chartData.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Scatter>
                    </ScatterChart>
                  </ResponsiveContainer>
                  </div>
                </div>

                {/* Detail table */}
                <div className="glass-card p-5 space-y-3">
                  <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-foreground/80">
                    Detalhamento por Automação
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground font-display uppercase tracking-wider">
                          <th className="text-left py-2 pr-4">Nome</th>
                          <th className="text-left py-2 pr-4">Tipo</th>
                          <th className="text-right py-2 pr-4">Horas</th>
                          <th className="text-right py-2 pr-4">Val. Recorrente/Mês</th>
                          <th className="text-right py-2 pr-4">Recorrência Anual</th>
                          <th className="text-right py-2 pr-4">Retorno Anual</th>
                          <th className="text-right py-2 pr-4">ROI %</th>
                          <th className="text-right py-2 pr-4">Payback</th>
                          <th className="text-right py-2 pr-4">FTE As Is</th>
                          <th className="text-right py-2 pr-4">FTE To Be</th>
                          <th className="text-right py-2">Retrabalho</th>
                        </tr>
                      </thead>
                      <tbody>
                        {enriched.map(({ row, inputs, results, horas, investment, roi, fteToBe, custoRecorrente }) => {
                          const isSelected = selected.has(row.id);
                          const isSaving = savingIds.has(row.id);
                          const isOwner = row.created_by === user?.id;
                          const displayVal = recorrenteDisplay[row.id] ?? String(row.custo_medio_rpa ?? 0);
                          return (
                            <tr
                              key={row.id}
                              className={`border-b border-border/50 transition-opacity ${isSelected ? "" : "opacity-30"}`}
                            >
                              <td className="py-2 pr-4 font-semibold text-foreground max-w-[160px] truncate">{row.nome}</td>
                              <td className="py-2 pr-4">
                                <Badge variant="secondary" className="text-[10px] font-display">
                                  {row.type === "ai" ? "IA" : "RPA"}
                                </Badge>
                              </td>
                              <td className="py-2 pr-4 text-right">{fmt(horas)}h</td>
                              <td className="py-2 pr-4 text-right">
                                <div className="flex items-center justify-end gap-1">
                                  {isSaving && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />}
                                  <input
                                    type="number"
                                    min={0}
                                    disabled={!isOwner || isSaving}
                                    value={displayVal}
                                    onChange={(e) =>
                                      setRecorrenteDisplay((prev) => ({ ...prev, [row.id]: e.target.value }))
                                    }
                                    onBlur={() => handleRecorrenteSave(row, inputs)}
                                    title={isOwner ? "Editar valor recorrente mensal" : "Apenas o criador pode editar"}
                                    className={`w-28 bg-muted border border-border rounded px-2 py-1 text-xs text-right font-mono tabular-nums focus:border-primary focus:outline-none transition-colors ${isOwner ? "cursor-text" : "cursor-not-allowed opacity-60"}`}
                                  />
                                </div>
                              </td>
                              <td className="py-2 pr-4 text-right">{fmtR(investment)}</td>
                              <td className="py-2 pr-4 text-right text-green-400">{fmtR(results.beneficiosAnuais)}</td>
                              <td className="py-2 pr-4 text-right font-semibold" style={{ color: paybackColor(results.paybackEstimado) }}>
                                {fmtPct(roi)}
                              </td>
                              <td className="py-2 pr-4 text-right">
                                <span className="font-semibold" style={{ color: paybackColor(results.paybackEstimado) }}>
                                  {results.paybackEstimado.toFixed(1)}m
                                </span>
                              </td>
                              <td className="py-2 pr-4 text-right">{results.fteInvestido.toFixed(2)}</td>
                              <td className="py-2 pr-4 text-right">{fteToBe.toFixed(2)}</td>
                              <td className="py-2 text-right">{fmtR(results.custoRetrabalho)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-border font-bold text-foreground">
                          <td className="py-2 pr-4" colSpan={2}>Total selecionados</td>
                          <td className="py-2 pr-4 text-right">{fmt(agg.totalHoras)}h</td>
                          <td className="py-2 pr-4 text-right text-muted-foreground">—</td>
                          <td className="py-2 pr-4 text-right">{fmtR(agg.totalInvestment)}</td>
                          <td className="py-2 pr-4 text-right text-green-400">{fmtR(agg.totalAnual)}</td>
                          <td className="py-2 pr-4 text-right" style={{ color: paybackColor(agg.avgPayback) }}>{fmtPct(agg.roiTotal)}</td>
                          <td className="py-2 pr-4 text-right">{agg.avgPayback.toFixed(1)}m</td>
                          <td className="py-2 pr-4 text-right">{agg.totalFteAsIs.toFixed(2)}</td>
                          <td className="py-2 pr-4 text-right">{agg.totalFteToBe.toFixed(2)}</td>
                          <td className="py-2 text-right">{fmtR(agg.totalRetrabalho)}</td>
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
                            <div className="p-3 pt-2 text-xs text-muted-foreground whitespace-pre-wrap border border-border/50 rounded-b-lg bg-muted/20">
                              {inputs.passoAPasso}
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      ))}
                  </div>
                </div>
              </>
            )}

            {agg.count === 0 && (
              <div className="glass-card p-12 text-center">
                <p className="text-muted-foreground font-display text-sm">Nenhuma automação selecionada. Marque ao menos uma para ver a análise.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientAnalysis;
