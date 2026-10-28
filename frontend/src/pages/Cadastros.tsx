import { useState, useEffect, useRef } from "react";
import { ClipboardList, Plus, Trash2, Loader2, Save, Upload, FileText, X as XIcon, Pencil, Check, Download } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import AppLayout from "@/components/AppLayout";
import { PageTitle } from "@/components/PageTitle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  LookupItem, AppSetting, WordTemplateInfo,
  apiGetLookup, apiCreateLookup, apiDeleteLookup,
  apiGetSettings, apiUpdateSetting,
  apiListWordTemplates, apiGetWordTemplate, apiUploadWordTemplate, apiDeleteWordTemplate,
  apiGetPPTXTemplate, apiUploadPPTXTemplate, apiDeletePPTXTemplate,
  apiGetPremises, apiSavePremises,
} from "@/lib/api";
import {
  ENTRADA_DADOS_OPTIONS, ESCANEADOS_OPTIONS, DECISAO_OPTIONS, ESTABILIDADE_OPTIONS,
  FREQUENCIA_OPTIONS, PICOS_OPTIONS, ETAPAS_OPTIONS, DIFICULDADE_OPTIONS,
  APLICACOES_OPTIONS, CITRIX_OPTIONS, ESTRUTURADO_OPTIONS,
} from "@/lib/rpa-calculator";
import {
  PADRAO_ERP_OPTIONS, AI_NAO_ESTRUTURADO_OPTIONS, RACIOCINIO_OPTIONS,
  AI_APRENDIZADO_OPTIONS, AI_ETAPAS_OPTIONS, AI_DIFICULDADE_OPTIONS,
  AI_APLICACOES_OPTIONS, AI_APIS_OPTIONS,
} from "@/lib/ai-calculator";

// ── Lookup Section ─────────────────────────────────────────────────────────────

const LOOKUP_TABS = [
  { key: "area",     label: "Área / Departamento" },
  { key: "sistema",  label: "Sistemas Utilizados" },
  { key: "segmento", label: "Segmento" },
];

function LookupSection({ type }: { type: string }) {
  const [items, setItems] = useState<LookupItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newLabel, setNewLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { fetchItems(); }, [type]);

  const fetchItems = async () => {
    setLoading(true);
    try { setItems(await apiGetLookup(type)); }
    catch (err: any) { toast.error("Erro", { description: err.message }); }
    finally { setLoading(false); }
  };

  const handleAdd = async () => {
    const label = newLabel.trim();
    if (!label) return;
    if (items.some((i) => i.label.toLowerCase() === label.toLowerCase())) {
      toast.error("Duplicado", { description: `"${label}" já está cadastrado.` });
      return;
    }
    setSaving(true);
    try {
      const created = await apiCreateLookup(type, label);
      setItems((prev) => [...prev, created].sort((a, b) => a.label.localeCompare(b.label)));
      setNewLabel("");
      inputRef.current?.focus();
      toast.success("Cadastrado!", { description: `"${label}" adicionado.` });
    } catch (err: any) {
      toast.error("Erro", { description: err.message });
    } finally { setSaving(false); }
  };

  const handleDelete = async (item: LookupItem) => {
    setDeletingId(item.id);
    try {
      await apiDeleteLookup(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      toast.success("Removido", { description: `"${item.label}" foi removido.` });
    } catch (err: any) {
      toast.error("Erro", { description: err.message });
    } finally { setDeletingId(null); }
  };

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        <Input ref={inputRef} value={newLabel} onChange={(e) => setNewLabel(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder="Novo item..." className="bg-muted border-border max-w-sm" disabled={saving} />
        <Button size="sm" onClick={handleAdd} disabled={saving || !newLabel.trim()}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span className="ml-1.5">Adicionar</span>
        </Button>
      </div>
      {loading ? (
        <div className="space-y-1.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-muted-foreground text-sm py-4">Nenhum item cadastrado ainda.</p>
      ) : (
        <div className="space-y-1.5">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/50 border border-border/50 group">
              <span className="text-sm text-foreground">{item.label}</span>
              <button onClick={() => handleDelete(item)} disabled={deletingId === item.id}
                className="text-muted-foreground hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50">
                {deletingId === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          ))}
          <p className="text-xs text-muted-foreground pt-1">
            {items.length} {items.length === 1 ? "item" : "itens"} cadastrados
          </p>
        </div>
      )}
    </div>
  );
}

// ── Settings Section ───────────────────────────────────────────────────────────

const SKIP = "__skip__";

type SettingMeta =
  | { key: string; label: string; type: "number" }
  | { key: string; label: string; type: "select"; options: { value: string; label: string }[] };

const SIM_NAO = [{ value: "sim", label: "Sim" }, { value: "nao", label: "Não" }];

const SETTINGS_GROUPS: { title: string; description?: string; fields: SettingMeta[] }[] = [
  {
    title: "Compartilhados — RPA e IA",
    fields: [
      { key: "fill_entradaDados",          label: "Entrada de Dados",              type: "select", options: ENTRADA_DADOS_OPTIONS },
      { key: "fill_dadosEscaneados",       label: "Dados Escaneados (OCR)",        type: "select", options: ESCANEADOS_OPTIONS },
      { key: "fill_frequencia",            label: "Frequência",                    type: "select", options: FREQUENCIA_OPTIONS },
      { key: "fill_volumeTransacoes",      label: "Volume de Transações",          type: "number" },
      { key: "fill_tempoMedioTransacao",   label: "Tempo Médio por Transação (min)", type: "number" },
      { key: "fill_qtdColaboradores",      label: "Qtd. de Colaboradores",         type: "number" },
      { key: "fill_custoTotalMensal",      label: "Custo Total Mensal (R$)",       type: "number" },
      { key: "fill_mediaErrosHumanos",     label: "Média de Erros Humanos (%)",    type: "number" },
      { key: "fill_mediaCasosIncompletos", label: "Casos Incompletos (%)",         type: "number" },
      { key: "fill_cargaHorariaDiaria",    label: "Carga Horária Diária (h)",      type: "number" },
      { key: "fill_mediaDiasMes",          label: "Média de Dias Úteis",           type: "number" },
      { key: "fill_percentualDigital",     label: "% Dados Digitais",              type: "number" },
      { key: "fill_documentacao",          label: "Documentação (h)",              type: "number" },
      { key: "fill_homologacao",           label: "Homologação (h)",               type: "number" },
      { key: "fill_operacaoAssistida",     label: "Operação Assistida (h)",        type: "number" },
      { key: "fill_acrescimoHoras",        label: "Acréscimo de Horas",            type: "number" },
      { key: "fill_margemPercentual",      label: "Margem (%)",                    type: "number" },
      { key: "fill_percentualSustentacao", label: "% Sustentação",                 type: "number" },
    ],
  },
  {
    title: "Apenas RPA",
    fields: [
      { key: "fill_custoMedioRPA",          label: "Custo Médio — TCEC (R$)",    type: "number" },
      { key: "fill_captcha",                label: "CAPTCHA",                   type: "select", options: SIM_NAO },
      { key: "fill_decisaoRegras",          label: "Tipo de Decisão",           type: "select", options: DECISAO_OPTIONS },
      { key: "fill_mudancaProcesso",        label: "Estabilidade do Processo",  type: "select", options: ESTABILIDADE_OPTIONS },
      { key: "fill_mudancaSistema",         label: "Estabilidade dos Sistemas", type: "select", options: ESTABILIDADE_OPTIONS },
      { key: "fill_picosProcesso",          label: "Picos do Processo",         type: "select", options: PICOS_OPTIONS },
      { key: "fill_rpa_qtdEtapas",          label: "Quantidade de Etapas",      type: "select", options: ETAPAS_OPTIONS },
      { key: "fill_rpa_dificuldadeDecisoes",label: "Dificuldade das Decisões",  type: "select", options: DIFICULDADE_OPTIONS },
      { key: "fill_rpa_qtdAplicacoes",      label: "Nº de Aplicações",          type: "select", options: APLICACOES_OPTIONS },
      { key: "fill_citrixVDI",              label: "Citrix / VDI",              type: "select", options: CITRIX_OPTIONS },
      { key: "fill_percentualEstruturado",  label: "% Dados Estruturados",      type: "select", options: ESTRUTURADO_OPTIONS },
    ],
  },
  {
    title: "Apenas IA",
    fields: [
      { key: "fill_padraoERP",                label: "Padrão do ERP",                    type: "select", options: PADRAO_ERP_OPTIONS },
      { key: "fill_autenticacaoAvancada",     label: "Autenticação Avançada",            type: "select", options: SIM_NAO },
      { key: "fill_nivelRaciocinio",          label: "Nível de Raciocínio",              type: "select", options: RACIOCINIO_OPTIONS },
      { key: "fill_estabilidadeProcesso",     label: "Estabilidade do Processo (IA)",    type: "select", options: ESTABILIDADE_OPTIONS },
      { key: "fill_estabilidadeSistemas",     label: "Estabilidade dos Sistemas (IA)",   type: "select", options: ESTABILIDADE_OPTIONS },
      { key: "fill_aprendizadoContinuo",      label: "Aprendizado Contínuo",             type: "select", options: AI_APRENDIZADO_OPTIONS },
      { key: "fill_ai_qtdEtapas",             label: "Quantidade de Etapas (IA)",        type: "select", options: AI_ETAPAS_OPTIONS },
      { key: "fill_ai_dificuldadeDecisoes",   label: "Dificuldade das Decisões (IA)",    type: "select", options: AI_DIFICULDADE_OPTIONS },
      { key: "fill_ai_qtdAplicacoes",         label: "Nº de Aplicações / Sistemas (IA)", type: "select", options: AI_APLICACOES_OPTIONS },
      { key: "fill_apisIntegrados",           label: "APIs e Serviços Externos",              type: "select", options: AI_APIS_OPTIONS },
      { key: "fill_percentualNaoEstruturado", label: "% Dados Não Estruturados",              type: "select", options: AI_NAO_ESTRUTURADO_OPTIONS },
      { key: "fill_ai_custoMedioRPA",         label: "Valor Recorrente da Automação (Mensal)", type: "number" },
    ],
  },
];

function SettingRow({
  meta,
  value,
  onChange,
}: {
  meta: SettingMeta;
  value: string;
  onChange: (v: string) => void;
}) {
  if (meta.type === "select") {
    return (
      <div className="flex items-center gap-3">
        <label className="text-sm text-foreground w-56 shrink-0">{meta.label}</label>
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="bg-muted border-border w-72">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SKIP} className="text-muted-foreground italic">Não preencher</SelectItem>
            {meta.options.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <label className="text-sm text-foreground w-56 shrink-0">{meta.label}</label>
      <Input
        type="number"
        value={value === SKIP ? "" : value}
        placeholder="Não preencher"
        onChange={(e) => onChange(e.target.value === "" ? SKIP : e.target.value)}
        className="bg-muted border-border w-36"
      />
    </div>
  );
}

function SettingsSection() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [original, setOriginal] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiGetSettings()
      .then((rows: AppSetting[]) => {
        const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
        setValues(map);
        setOriginal(map);
      })
      .catch(() => toast.error("Erro", { description: "Falha ao carregar configurações." }))
      .finally(() => setLoading(false));
  }, []);

  const isDirty = JSON.stringify(values) !== JSON.stringify(original);

  const handleSaveAll = async () => {
    if (!isDirty) return;
    setSaving(true);
    try {
      const changed = Object.entries(values).filter(([k, v]) => original[k] !== v);
      await Promise.all(changed.map(([k, v]) => apiUpdateSetting(k, v)));
      setOriginal({ ...values });
      toast.success("Salvo!", { description: "Configurações atualizadas com sucesso." });
    } catch (err: any) {
      toast.error("Erro", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-48 rounded" />
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, j) => (
                <Skeleton key={j} className="h-9 w-full rounded-md" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <p className="text-xs text-muted-foreground">
        Configure os valores padrão preenchidos pelo botão <strong>"Preencher Campos"</strong>.
        Selecione <em>"Não preencher"</em> para deixar o campo em branco (preenchimento manual).
      </p>

      {SETTINGS_GROUPS.map((group) => (
        <div key={group.title} className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">
            {group.title}
          </h3>
          <div className="space-y-3">
            {group.fields.map((meta) => (
              <SettingRow
                key={meta.key}
                meta={meta}
                value={values[meta.key] ?? SKIP}
                onChange={(v) => setValues((prev) => ({ ...prev, [meta.key]: v }))}
              />
            ))}
          </div>
        </div>
      ))}

      <Button onClick={handleSaveAll} disabled={saving || !isDirty} className="font-display text-xs">
        {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Save className="w-4 h-4 mr-1.5" />}
        Salvar Configurações
      </Button>
    </div>
  );
}

// ── BC Settings Section ────────────────────────────────────────────────────────

const YEARS = [1, 2, 3, 4, 5, 6, 7];

function BCArrayTable({
  prefix, label,
  values,
  fracToPct,
  onChange,
}: {
  prefix: string;
  label: string;
  values: Record<string, string>;
  fracToPct: (key: string) => string;
  onChange: (key: string, v: string) => void;
}) {
  const pctToFrac = (v: string) => String(parseFloat(v) / 100 || 0);
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{label} — %</p>
      <div className="flex gap-2 flex-wrap">
        {YEARS.map(y => (
          <div key={y} className="flex flex-col items-center gap-1">
            <span className="text-[10px] text-muted-foreground">Ano {y}</span>
            <Input
              type="number"
              step="0.01"
              className="bg-muted border-border w-20 text-center text-xs"
              value={fracToPct(`${prefix}_y${y}`)}
              onChange={e => onChange(`${prefix}_y${y}`, pctToFrac(e.target.value))}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function BCSettingsSection() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [original, setOriginal] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiGetSettings()
      .then((rows: AppSetting[]) => {
        const bcRows = rows.filter(r => r.key.startsWith('bc_'));
        const map = Object.fromEntries(bcRows.map(r => [r.key, r.value]));
        setValues(map);
        setOriginal(map);
      })
      .catch(() => toast.error("Erro", { description: "Falha ao carregar configurações do BC." }))
      .finally(() => setLoading(false));
  }, []);

  const isDirty = JSON.stringify(values) !== JSON.stringify(original);

  const set = (key: string, v: string) => setValues(prev => ({ ...prev, [key]: v }));
  const pctToFrac = (v: string) => String(parseFloat(v) / 100 || 0);
  const fracToPct = (key: string) => {
    const f = parseFloat(values[key] ?? '0');
    return isNaN(f) ? '' : String(Math.round(f * 100 * 1e6) / 1e6);
  };

  const handleSave = async () => {
    if (!isDirty) return;
    setSaving(true);
    try {
      const changed = Object.entries(values).filter(([k, v]) => original[k] !== v);
      await Promise.all(changed.map(([k, v]) => apiUpdateSetting(k, v)));
      setOriginal({ ...values });
      toast.success("Salvo!", { description: "Configurações do BC atualizadas." });
    } catch (err: any) {
      toast.error("Erro", { description: err.message });
    } finally { setSaving(false); }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full rounded-md" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <p className="text-xs text-muted-foreground">
        Configure os valores padrão que serão aplicados a novos Business Cases.
        Percentuais devem ser inseridos como número (ex.: <strong>15</strong> para 15%).
      </p>

      {/* Scalars */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">
          Parâmetros Financeiros
        </h3>
        <div className="flex items-center gap-3">
          <label className="text-sm text-foreground w-56 shrink-0">WACC Brasil (%)</label>
          <Input type="number" step="0.01" className="bg-muted border-border w-36"
            value={fracToPct('bc_wacc')}
            onChange={e => set('bc_wacc', pctToFrac(e.target.value))} />
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm text-foreground w-56 shrink-0">Alíquota IR/CSLL (%)</label>
          <Input type="number" step="0.01" className="bg-muted border-border w-36"
            value={fracToPct('bc_taxRate')}
            onChange={e => set('bc_taxRate', pctToFrac(e.target.value))} />
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm text-foreground w-56 shrink-0">Custo Médio de Desligamento (R$)</label>
          <Input type="number" step="0.01" className="bg-muted border-border w-36"
            value={values['bc_terminationCost'] ?? '0'}
            onChange={e => set('bc_terminationCost', e.target.value)} />
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm text-foreground w-56 shrink-0">FTE Threshold para Desligamento</label>
          <Input type="number" step="0.5" className="bg-muted border-border w-36"
            value={values['bc_terminationFteThreshold'] ?? '1'}
            onChange={e => set('bc_terminationFteThreshold', e.target.value)} />
        </div>
      </div>

      {/* Annual arrays */}
      <div className="space-y-5">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">
          Projeções Anuais (7 Anos)
        </h3>
        <BCArrayTable prefix="bc_meritocracy"      label="Meritocracia"                    values={values} fracToPct={fracToPct} onChange={set} />
        <BCArrayTable prefix="bc_salaryInflation"  label="Inflação de Salário (Dissídio)"  values={values} fracToPct={fracToPct} onChange={set} />
        <BCArrayTable prefix="bc_otherInflation"   label="Inflação das Demais Despesas"    values={values} fracToPct={fracToPct} onChange={set} />
        <BCArrayTable prefix="bc_backofficeGrowth" label="Crescimento do BackOffice"       values={values} fracToPct={fracToPct} onChange={set} />
      </div>

      <Button onClick={handleSave} disabled={saving || !isDirty} className="font-display text-xs">
        {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Save className="w-4 h-4 mr-1.5" />}
        Salvar Configurações do BC
      </Button>
    </div>
  );
}

// ── AI Settings Section ────────────────────────────────────────────────────────

function AISettingsSection() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [original, setOriginal] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiGetSettings()
      .then((rows: AppSetting[]) => {
        const aiRows = rows.filter(r => r.key.startsWith('ai_'));
        const map = Object.fromEntries(aiRows.map(r => [r.key, r.value]));
        setValues(map);
        setOriginal(map);
      })
      .catch(() => toast.error("Erro", { description: "Falha ao carregar configurações da IA." }))
      .finally(() => setLoading(false));
  }, []);

  const isDirty = JSON.stringify(values) !== JSON.stringify(original);
  const set = (key: string, v: string) => setValues(prev => ({ ...prev, [key]: v }));

  const handleSave = async () => {
    if (!isDirty) return;
    setSaving(true);
    try {
      const changed = Object.entries(values).filter(([k, v]) => original[k] !== v && v.trim() !== '');
      await Promise.all(changed.map(([k, v]) => apiUpdateSetting(k, v)));
      setOriginal({ ...values });
      toast.success("Salvo!", { description: "Configurações da IA atualizadas." });
    } catch (err: any) {
      toast.error("Erro", { description: err.message });
    } finally { setSaving(false); }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full rounded-md" />
        <div className="grid sm:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-9 rounded-md" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">
        Configure o comportamento do assistente IA disponível no chat flutuante.
      </p>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground">Prompt do Sistema</label>
          <p className="text-xs text-muted-foreground">
            Define o comportamento e contexto do assistente. Equivalente ao campo <code className="bg-secondary px-1 rounded text-xs">system</code> da API.
          </p>
          <textarea
            rows={6}
            className="w-full rounded-md border border-border bg-muted px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-y"
            value={values['ai_system_prompt'] ?? ''}
            onChange={e => set('ai_system_prompt', e.target.value)}
            placeholder="Você é uma assistente virtual..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">Modelo</label>
            <Input
              className="bg-muted border-border"
              value={values['ai_model'] ?? 'gpt-4o'}
              onChange={e => set('ai_model', e.target.value)}
              placeholder="gpt-4o"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">Temperatura</label>
            <p className="text-xs text-muted-foreground">0 = determinístico, 1 = criativo</p>
            <Input
              type="number" min="0" max="2" step="0.1"
              className="bg-muted border-border"
              value={values['ai_temperature'] ?? '0'}
              onChange={e => set('ai_temperature', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">Máx. Tokens</label>
            <p className="text-xs text-muted-foreground">Limite de tokens por resposta</p>
            <Input
              type="number" min="64" max="4096" step="64"
              className="bg-muted border-border"
              value={values['ai_max_tokens'] ?? '512'}
              onChange={e => set('ai_max_tokens', e.target.value)}
            />
          </div>
        </div>
      </div>

      <Button onClick={handleSave} disabled={saving || !isDirty} className="font-display text-xs">
        {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Save className="w-4 h-4 mr-1.5" />}
        Salvar Configurações da IA
      </Button>
    </div>
  );
}

// ── Premissas Section ──────────────────────────────────────────────────────────

function PremissasSection() {
  const [items, setItems] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newText, setNewText] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiGetPremises()
      .then(setItems)
      .catch(() => toast.error('Erro', { description: 'Falha ao carregar premissas.' }))
      .finally(() => setLoading(false));
  }, []);

  const persist = async (next: string[]) => {
    setSaving(true);
    try {
      await apiSavePremises(next);
    } catch (err: any) {
      toast.error('Erro ao salvar', { description: err.message });
    } finally { setSaving(false); }
  };

  const handleAdd = async () => {
    const text = newText.trim();
    if (!text) return;
    const next = [...items, text];
    setItems(next);
    setNewText('');
    inputRef.current?.focus();
    await persist(next);
  };

  const handleRemove = async (idx: number) => {
    const next = items.filter((_, i) => i !== idx);
    setItems(next);
    await persist(next);
  };

  const startEdit = (idx: number) => {
    setEditingIdx(idx);
    setEditingText(items[idx]);
    setTimeout(() => editRef.current?.focus(), 0);
  };

  const confirmEdit = async () => {
    if (editingIdx === null) return;
    const text = editingText.trim();
    if (!text) { setEditingIdx(null); return; }
    const next = items.map((v, i) => (i === editingIdx ? text : v));
    setItems(next);
    setEditingIdx(null);
    await persist(next);
  };

  const cancelEdit = () => setEditingIdx(null);

  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">
        Defina as premissas padrão da proposta. Elas ficam disponíveis no template via{' '}
        <code className="bg-secondary px-1 rounded text-xs">{'{{#premises}}{{texto}}{{/premises}}'}</code>.
        As alterações são salvas automaticamente.
      </p>

      {/* Add new */}
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          value={newText}
          onChange={e => setNewText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
          placeholder="Nova premissa..."
          className="bg-muted border-border flex-1"
          disabled={saving}
        />
        <Button size="sm" onClick={handleAdd} disabled={!newText.trim() || saving}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span className="ml-1.5">Adicionar</span>
        </Button>
      </div>

      {/* List */}
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-2">Nenhuma premissa cadastrada.</p>
      ) : (
        <div className="space-y-1.5">
          {items.map((text, idx) => (
            <div key={idx} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-border/50 group">
              <span className="text-xs text-muted-foreground shrink-0 w-5 text-right">{idx + 1}.</span>

              {editingIdx === idx ? (
                <>
                  <Input
                    ref={editRef}
                    value={editingText}
                    onChange={e => setEditingText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') confirmEdit(); if (e.key === 'Escape') cancelEdit(); }}
                    className="h-7 text-sm flex-1 bg-background border-primary"
                  />
                  <button onClick={confirmEdit} className="text-primary hover:opacity-70 transition-opacity">
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={cancelEdit} className="text-muted-foreground hover:text-foreground transition-colors">
                    <XIcon className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <>
                  <span className="text-sm text-foreground flex-1">{text}</span>
                  <button
                    onClick={() => startEdit(idx)}
                    className="text-muted-foreground hover:text-primary transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleRemove(idx)}
                    className="text-muted-foreground hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          ))}
          <p className="text-xs text-muted-foreground pt-1">
            {items.length} {items.length === 1 ? 'premissa' : 'premissas'} cadastradas
          </p>
        </div>
      )}
    </div>
  );
}

// ── Template Section ───────────────────────────────────────────────────────────

const TEMPLATE_VARIABLES = [
  { group: 'PPTX — Marcador de posição', vars: [
    { key: '{{processos}}', desc: 'Slide marcador — substitua por este placeholder no seu template PPTX para definir onde os slides de cada processo serão inseridos. Remova ou mova este slide no seu template conforme a ordem desejada.' },
  ]},
  { group: 'Proposta', vars: [
    { key: '{{titulo}}', desc: 'Título da proposta' },
    { key: '{{clientName}}', desc: 'Nome do cliente' },
    { key: '{{responsavel}}', desc: 'E-mail do responsável' },
    { key: '{{dataGeracao}}', desc: 'Data de geração completa (dd/mm/aaaa) — ex: 20/04/2026' },
    { key: '{{dia}}', desc: 'Dia da geração — ex: 20' },
    { key: '{{mes}}', desc: 'Mês da geração — ex: 04' },
    { key: '{{ano}}', desc: 'Ano da geração — ex: 2026' },
    { key: '{{diaExtenso}}', desc: 'Dia por extenso — ex: vinte' },
    { key: '{{mesExtenso}}', desc: 'Mês por extenso — ex: Abril' },
    { key: '{{anoExtenso}}', desc: 'Ano por extenso — ex: dois mil e vinte e seis' },
    { key: '{{validadeDias}}', desc: 'Validade em dias' },
    { key: '{{introducao}}', desc: 'Texto de introdução / apresentação' },
    { key: '{{condicoesComerciais}}', desc: 'Condições comerciais da proposta (forma de pagamento, prazo, SLA, etc.)' },
    { key: '{{premissasAdicionais}}', desc: 'Premissas adicionais específicas desta proposta (texto livre informado na tela de Propostas)' },
  ]},
  { group: 'Totais', vars: [
    { key: '{{totalProcessos}}', desc: 'Nº de processos selecionados' },
    { key: '{{totalHoras}}', desc: 'Soma de horas estimadas' },
    { key: '{{totalROI}}', desc: 'Soma do ROI anual (R$)' },
    { key: '{{totalInvestimento}}', desc: 'Soma do investimento total (R$)' },
  ]},
  { group: 'Premissas', vars: [
    { key: '{{premissasFormatadas}}', desc: 'Todas as premissas já formatadas com bullet points e quebras de linha (recomendado)' },
    { key: '{{texto}}', desc: 'Texto de cada premissa (use dentro do loop {{#premises}} ... {{/premises}})' },
  ]},
  { group: 'Loop de processos — envolva com {{#estimates}} ... {{/estimates}}', vars: [
    { key: '{{nome}}', desc: 'Nome do processo / agente' },
    { key: '{{tipo}}', desc: 'Tipo: RPA ou IA' },
    { key: '{{area}}', desc: 'Área / departamento' },
    { key: '{{frequencia}}', desc: 'Frequência de execução' },
    { key: '{{horas}}', desc: 'Horas estimadas de desenvolvimento' },
    { key: '{{viabilidade}}', desc: 'Viável / Inviável' },
    { key: '{{roiAnual}}', desc: 'ROI anual (R$)' },
    { key: '{{investimento}}', desc: 'Investimento total estimado (R$)' },
    { key: '{{custoImplantacao}}', desc: 'Custo de implantação (R$)' },
    { key: '{{payback}}', desc: 'Payback estimado (ex: 4.2 meses)' },
    { key: '{{sistemas}}', desc: 'Sistemas / aplicações utilizados' },
    { key: '{{qtdColaboradores}}', desc: 'Quantidade de colaboradores envolvidos' },
    { key: '{{custoMensal}}', desc: 'Custo total mensal da operação (R$)' },
    { key: '{{volumeTransacoes}}', desc: 'Volume de transações por período' },
    { key: '{{tempoMedioTransacao}}', desc: 'Tempo médio por transação (min)' },
    { key: '{{cargaHorariaDiaria}}', desc: 'Carga horária diária (h)' },
    { key: '{{mediaDiasMes}}', desc: 'Média de dias úteis por mês' },
    { key: '{{mediaErrosHumanos}}', desc: 'Taxa média de erros humanos (%)' },
    { key: '{{percentualDigital}}', desc: 'Percentual de dados digitais (%)' },
    { key: '{{passoAPasso}}', desc: 'Passo a passo completo formatado pela IA (texto único com quebras de linha)' },
    { key: '{{passo1}} … {{passo10}}', desc: 'Cada passo individualmente — ideal para caixas no PPTX (vazio se não existir)' },
    { key: '{{comentarios}}', desc: 'Comentários / observações adicionais' },
    { key: '{{linkEspecificacao}}', desc: 'Link da especificação técnica' },
  ]},
  { group: 'Análise Técnica — também dentro de {{#estimates}} ... {{/estimates}}', vars: [
    { key: '{{veredito}}', desc: 'Veredito (Viável / Viável com ressalvas / Inviável ...)' },
    { key: '{{justificativaViabilidade}}', desc: 'Justificativa do veredito' },
    { key: '{{sugestaoPoC}}', desc: 'Sugestão de Prova de Conceito (PoC)' },
    { key: '{{escopo}}', desc: 'Escopo' },
    { key: '{{premissasTecnicas}}', desc: 'Premissas técnicas' },
    { key: '{{restricoes}}', desc: 'Restrições' },
    { key: '{{dinamicaExecucao}}', desc: 'Dinâmica de execução' },
    { key: '{{analiseTecnicaPassoAPasso}}', desc: 'Análise do passo a passo (da aba Análise Técnica)' },
    { key: '{{impedimentos}}', desc: 'Impedimentos' },
    { key: '{{riscos}}', desc: 'Riscos' },
    { key: '{{scoreTecnico}}', desc: 'Score do scorecard (soma das notas)' },
    { key: '{{esforcoHoras}}', desc: 'Esforço estimado em horas (derivado do score)' },
    { key: '{{senioridade}}', desc: 'Senioridade sugerida (derivada do score)' },
    { key: '{{#scorecard}} ... {{/scorecard}}', desc: 'Loop dos critérios do scorecard — dentro dele use {{criterio}}, {{nota}} e {{justificativa}}' },
  ]},
];

function fmtBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

function TemplateSection() {
  const [templates, setTemplates] = useState<WordTemplateInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const loadTemplates = () =>
    apiListWordTemplates()
      .then(setTemplates)
      .catch(() => {})
      .finally(() => setLoading(false));

  useEffect(() => { loadTemplates(); }, []);

  const handleFile = async (file: File) => {
    if (!newName.trim()) {
      toast.error('Nome obrigatório', { description: 'Dê um nome ao template antes de selecionar o arquivo.' });
      return;
    }
    if (!file.name.endsWith('.docx') && !file.name.endsWith('.doc')) {
      toast.error('Arquivo inválido', { description: 'Selecione um arquivo .docx ou .doc' });
      return;
    }

    // Validate that the file is ZIP-based (OOXML). Old .doc files are binary OLE
    // and start with D0 CF 11 E0 — they cannot be processed by docxtemplater.
    const header = await file.slice(0, 4).arrayBuffer();
    const bytes = new Uint8Array(header);
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4B; // PK magic
    if (!isZip) {
      toast.error('Formato não suportado', {
        description: 'Arquivos .doc (formato antigo) não são compatíveis. Abra o arquivo no Word, salve como "Documento Word (.docx)" e faça o upload novamente.',
      });
      return;
    }

    setUploading(true);
    setUploadPct(0);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const name = newName.trim();
      await apiUploadWordTemplate(name, file.name, base64, setUploadPct);
      toast.success('Template salvo!', { description: `"${name}" configurado com sucesso.` });
      setAdding(false);
      setNewName('');
      loadTemplates();
    } catch (err: any) {
      toast.error('Erro', { description: err.message });
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const handleDownload = async (t: WordTemplateInfo) => {
    try {
      const full = await apiGetWordTemplate(t.id);
      const byteChars = atob(full.base64);
      const bytes = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = full.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error('Erro', { description: err.message });
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await apiDeleteWordTemplate(id);
      setTemplates(prev => prev.filter(t => t.id !== id));
      toast.success('Template removido');
    } catch (err: any) {
      toast.error('Erro', { description: err.message });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <p className="text-xs text-muted-foreground">
        Cadastre um ou mais templates <strong>.docx</strong> com variáveis no padrão{' '}
        <code className="bg-secondary px-1 rounded text-xs">{'{{variavel}}'}</code>.
        Dê um nome a cada template — esse nome vira o botão de geração na tela de Propostas.
        Arquivos <strong>.doc</strong> (formato antigo) precisam ser convertidos para <strong>.docx</strong> no Word antes do upload.
      </p>

      {/* Lista de templates */}
      <div>
        <div className="flex items-center justify-between border-b border-border pb-2 mb-4">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Templates Cadastrados
          </h3>
          {!adding && (
            <button
              onClick={() => setAdding(true)}
              className="flex items-center gap-1.5 px-3 h-7 rounded-md border border-primary/40 text-xs text-primary hover:bg-primary/5 transition-colors"
            >
              <Plus className="w-3 h-3" />
              Adicionar Template
            </button>
          )}
        </div>

        <div className="space-y-2">
          {loading ? (
            <Skeleton className="h-16 w-full rounded-lg" />
          ) : (
            <>
              {templates.map(t => (
                <div key={t.id} className="flex items-center gap-3 p-4 rounded-lg border border-border bg-muted/30">
                  <FileText className="w-5 h-5 text-primary shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{t.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {t.fileName} · {fmtBytes(t.size)}
                      {t.uploadedAt && <> · {new Date(t.uploadedAt).toLocaleDateString('pt-BR')}</>}
                      {t.uploadedBy && <> · {t.uploadedBy}</>}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDownload(t)}
                    className="flex items-center gap-1.5 px-3 h-7 rounded-md border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    Baixar
                  </button>
                  <button
                    onClick={() => handleDelete(t.id)}
                    disabled={deletingId === t.id}
                    className="flex items-center gap-1.5 px-3 h-7 rounded-md border border-red-200 text-xs text-red-500 hover:bg-red-50 disabled:opacity-50 transition-colors"
                  >
                    {deletingId === t.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <XIcon className="w-3 h-3" />}
                    Remover
                  </button>
                </div>
              ))}

              {templates.length === 0 && !adding && (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  Nenhum template cadastrado ainda.
                </p>
              )}
            </>
          )}

          {adding && (
            <div className="p-4 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 space-y-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Nome do template (aparecerá como botão em Propostas)</label>
                <Input
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="Ex.: Proposta Padrão"
                  disabled={uploading}
                  autoFocus
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => inputRef.current?.click()}
                  disabled={uploading || !newName.trim()}
                  className="flex items-center gap-1.5 px-3 h-8 rounded-md border border-border text-xs text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
                >
                  {uploading
                    ? <><Loader2 className="w-3 h-3 animate-spin" /> Enviando... {uploadPct}%</>
                    : <><Upload className="w-3 h-3" /> Selecionar arquivo .docx</>
                  }
                </button>
                <button
                  onClick={() => { setAdding(false); setNewName(''); }}
                  disabled={uploading}
                  className="flex items-center gap-1.5 px-3 h-8 rounded-md text-xs text-muted-foreground hover:text-foreground disabled:opacity-50 transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".docx,.doc"
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }}
        />
      </div>

      {/* Variables reference */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b border-border pb-2 mb-4">
          Variáveis Disponíveis
        </h3>
        <div className="space-y-5">
          {TEMPLATE_VARIABLES.map(group => (
            <div key={group.group}>
              <p className="text-xs font-medium text-foreground mb-2">{group.group}</p>
              <div className="space-y-1">
                {group.vars.map(v => (
                  <div key={v.key} className="flex items-center gap-3 py-1">
                    <code className="text-xs bg-secondary text-primary px-1.5 py-0.5 rounded shrink-0">{v.key}</code>
                    <span className="text-xs text-muted-foreground">{v.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 space-y-3">
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
            <p className="text-xs text-amber-800 font-medium mb-1">Como usar variáveis simples:</p>
            <pre className="text-[11px] text-amber-700 whitespace-pre-wrap">{`Proposta gerada em {{dia}}/{{mes}}/{{ano}}
Cliente: {{clientName}}
Responsável: {{responsavel}}`}</pre>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
            <p className="text-xs text-amber-800 font-medium mb-1">Como usar loop de processos:</p>
            <pre className="text-[11px] text-amber-700 whitespace-pre-wrap">{`{{#estimates}}
  Processo: {{nome}} ({{tipo}})
  Horas: {{horas}} | ROI: {{roiAnual}} | Payback: {{payback}}
{{/estimates}}`}</pre>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
            <p className="text-xs text-amber-800 font-medium mb-1">Como usar premissas:</p>
            <pre className="text-[11px] text-amber-700 whitespace-pre-wrap">{`Opção 1 — variável única com bullets prontos:
{{premissasFormatadas}}

Opção 2 — loop manual:
{{#premises}}
  {{texto}}
{{/premises}}`}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PPTX Template Section ──────────────────────────────────────────────────────

function PPTXTemplateSection() {
  const [template, setTemplate] = useState<{ name: string; size: number; uploadedAt: string | null; uploadedBy: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiGetPPTXTemplate()
      .then(t => setTemplate(t ? { name: t.name, size: t.size, uploadedAt: t.uploadedAt, uploadedBy: t.uploadedBy } : null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleFile = async (file: File) => {
    if (!file.name.endsWith('.pptx')) {
      toast.error('Arquivo inválido', { description: 'Selecione um arquivo .pptx' });
      return;
    }
    const header = await file.slice(0, 4).arrayBuffer();
    const bytes = new Uint8Array(header);
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4B;
    if (!isZip) {
      toast.error('Formato não suportado', { description: 'O arquivo não é um .pptx válido.' });
      return;
    }
    setUploading(true);
    setUploadPct(0);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      await apiUploadPPTXTemplate(file.name, base64, setUploadPct);
      setTemplate({ name: file.name, size: file.size, uploadedAt: new Date().toISOString(), uploadedBy: null });
      toast.success('Template salvo!', { description: `"${file.name}" configurado com sucesso.` });
    } catch (err: any) {
      toast.error('Erro', { description: err.message });
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const handleDownload = async () => {
    try {
      const t = await apiGetPPTXTemplate();
      if (!t) return;
      const byteChars = atob(t.base64);
      const bytes = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = t.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error('Erro', { description: err.message });
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiDeletePPTXTemplate();
      setTemplate(null);
      toast.success('Template removido');
    } catch (err: any) {
      toast.error('Erro', { description: err.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">
        Faça upload de um arquivo <strong>.pptx</strong> com variáveis no padrão{' '}
        <code className="bg-secondary px-1 rounded text-xs">{'{{variavel}}'}</code>.
        Ao gerar o PowerPoint na tela de Propostas, o template será usado e as variáveis substituídas automaticamente.
        As mesmas variáveis do template Word estão disponíveis.
      </p>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b border-border pb-2 mb-4">
          Template Atual
        </h3>

        {loading ? (
          <Skeleton className="h-16 w-full rounded-lg" />
        ) : template ? (
          <div className="flex items-center gap-3 p-4 rounded-lg border border-border bg-muted/30">
            <FileText className="w-5 h-5 text-primary shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{template.name}</p>
              <p className="text-xs text-muted-foreground">
                Template ativo · {fmtBytes(template.size)}
                {template.uploadedAt && <> · {new Date(template.uploadedAt).toLocaleDateString('pt-BR')}</>}
                {template.uploadedBy && <> · {template.uploadedBy}</>}
              </p>
            </div>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 h-7 rounded-md border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <Download className="w-3 h-3" />
              Baixar
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-1.5 px-3 h-7 rounded-md border border-red-200 text-xs text-red-500 hover:bg-red-50 disabled:opacity-50 transition-colors"
            >
              {deleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <XIcon className="w-3 h-3" />}
              Remover
            </button>
            <button
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 px-3 h-7 rounded-md border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
            >
              {uploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
              Trocar
            </button>
          </div>
        ) : (
          <button
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="w-full flex flex-col items-center gap-2 p-8 rounded-lg border-2 border-dashed border-border hover:border-primary/50 hover:bg-primary/5 disabled:opacity-50 transition-colors"
          >
            {uploading
              ? <Loader2 className="w-6 h-6 text-primary animate-spin" />
              : <Upload className="w-6 h-6 text-muted-foreground" />
            }
            <span className="text-sm text-muted-foreground">
              {uploading ? `Enviando... ${uploadPct}%` : 'Clique para selecionar o template .pptx'}
            </span>
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept=".pptx"
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }}
        />
      </div>

      {/* Variables reference */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b border-border pb-2 mb-4">
          Variáveis Disponíveis
        </h3>
        <div className="space-y-5">
          {TEMPLATE_VARIABLES.map(group => (
            <div key={group.group}>
              <p className="text-xs font-medium text-foreground mb-2">{group.group}</p>
              <div className="space-y-1">
                {group.vars.map(v => (
                  <div key={v.key} className="flex items-center gap-3 py-1">
                    <code className="text-xs bg-secondary text-primary px-1.5 py-0.5 rounded shrink-0">{v.key}</code>
                    <span className="text-xs text-muted-foreground">{v.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 space-y-3">
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
            <p className="text-xs text-amber-800 font-medium mb-1">Como usar variáveis simples:</p>
            <pre className="text-[11px] text-amber-700 whitespace-pre-wrap">{`Proposta gerada em {{dia}}/{{mes}}/{{ano}}
Cliente: {{clientName}}
Responsável: {{responsavel}}`}</pre>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
            <p className="text-xs text-amber-800 font-medium mb-1">Como usar loop de processos:</p>
            <pre className="text-[11px] text-amber-700 whitespace-pre-wrap">{`{{#estimates}}
  Processo: {{nome}} ({{tipo}})
  Horas: {{horas}} | ROI: {{roiAnual}} | Payback: {{payback}}
{{/estimates}}`}</pre>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
            <p className="text-xs text-amber-800 font-medium mb-1">Como usar premissas:</p>
            <pre className="text-[11px] text-amber-700 whitespace-pre-wrap">{`Opção 1 — variável única com bullets prontos:
{{premissasFormatadas}}

Opção 2 — loop manual:
{{#premises}}
  {{texto}}
{{/premises}}`}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────────

export function CadastrosContent() {
  return (
    <Tabs defaultValue="viabilidade">
        <TabsList className="mb-6">
          <TabsTrigger value="viabilidade" className="font-display text-xs">Calculadora de Viabilidade</TabsTrigger>
          <TabsTrigger value="bc" className="font-display text-xs">Business Case</TabsTrigger>
          <TabsTrigger value="ia" className="font-display text-xs">Assistente IA</TabsTrigger>
          <TabsTrigger value="propostas" className="font-display text-xs">Propostas</TabsTrigger>
          <TabsTrigger value="pipeline" className="font-display text-xs">Pipeline</TabsTrigger>
        </TabsList>

        <TabsContent value="viabilidade">
          <div className="glass-card p-6">
            <Tabs defaultValue="area">
              <TabsList className="mb-6">
                {LOOKUP_TABS.map((t) => (
                  <TabsTrigger key={t.key} value={t.key} className="font-display text-xs">{t.label}</TabsTrigger>
                ))}
                <TabsTrigger value="config" className="font-display text-xs">Configurações Padrão</TabsTrigger>
              </TabsList>

              {LOOKUP_TABS.map((t) => (
                <TabsContent key={t.key} value={t.key}>
                  <LookupSection type={t.key} />
                </TabsContent>
              ))}

              <TabsContent value="config">
                <SettingsSection />
              </TabsContent>
            </Tabs>
          </div>
        </TabsContent>

        <TabsContent value="bc">
          <div className="glass-card p-6">
            <BCSettingsSection />
          </div>
        </TabsContent>

        <TabsContent value="ia">
          <div className="glass-card p-6">
            <AISettingsSection />
          </div>
        </TabsContent>

        <TabsContent value="propostas">
          <div className="glass-card p-6">
            <Tabs defaultValue="premissas">
              <TabsList className="mb-6">
                <TabsTrigger value="premissas" className="font-display text-xs">Premissas</TabsTrigger>
                <TabsTrigger value="template" className="font-display text-xs">Template Word</TabsTrigger>
                <TabsTrigger value="template-pptx" className="font-display text-xs">Template PPTX</TabsTrigger>
              </TabsList>
              <TabsContent value="premissas">
                <PremissasSection />
              </TabsContent>
              <TabsContent value="template">
                <TemplateSection />
              </TabsContent>
              <TabsContent value="template-pptx">
                <PPTXTemplateSection />
              </TabsContent>
            </Tabs>
          </div>
        </TabsContent>

        <TabsContent value="pipeline">
          <div className="glass-card p-6">
            <Tabs defaultValue="motivo">
              <TabsList className="mb-6">
                <TabsTrigger value="motivo" className="font-display text-xs">Motivo de Vitória / Perda</TabsTrigger>
                <TabsTrigger value="unidade" className="font-display text-xs">Unidade</TabsTrigger>
              </TabsList>
              <TabsContent value="motivo">
                <LookupSection type="motivo_resultado" />
              </TabsContent>
              <TabsContent value="unidade">
                <LookupSection type="unidade" />
              </TabsContent>
            </Tabs>
          </div>
        </TabsContent>
      </Tabs>
  );
}

const Cadastros = () => (
  <AppLayout>
    <div className="max-w-4xl mx-auto px-6 py-12 space-y-8">
      <PageTitle
        icon={ClipboardList}
        title="Cadastros"
        description="Gerencie as opções e configurações dos formulários."
      />
      <CadastrosContent />
    </div>
  </AppLayout>
);

export default Cadastros;
