import { useState, useEffect, useRef } from "react";
import { ClipboardList, Plus, Trash2, Loader2, Save } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import {
  LookupItem, AppSetting,
  apiGetLookup, apiCreateLookup, apiDeleteLookup,
  apiGetSettings, apiUpdateSetting,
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
  { key: "area",    label: "Área / Departamento" },
  { key: "sistema", label: "Sistemas Utilizados" },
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
    catch (err: any) { toast({ title: "Erro", description: err.message, variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const handleAdd = async () => {
    const label = newLabel.trim();
    if (!label) return;
    if (items.some((i) => i.label.toLowerCase() === label.toLowerCase())) {
      toast({ title: "Duplicado", description: `"${label}" já está cadastrado.`, variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const created = await apiCreateLookup(type, label);
      setItems((prev) => [...prev, created].sort((a, b) => a.label.localeCompare(b.label)));
      setNewLabel("");
      inputRef.current?.focus();
      toast({ title: "Cadastrado!", description: `"${label}" adicionado.` });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleDelete = async (item: LookupItem) => {
    setDeletingId(item.id);
    try {
      await apiDeleteLookup(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      toast({ title: "Removido", description: `"${item.label}" foi removido.` });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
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
        <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando...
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
      .catch(() => toast({ title: "Erro", description: "Falha ao carregar configurações.", variant: "destructive" }))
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
      toast({ title: "Salvo!", description: "Configurações atualizadas com sucesso." });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
        <Loader2 className="w-4 h-4 animate-spin" /> Carregando...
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

// ── Page ───────────────────────────────────────────────────────────────────────

const Cadastros = () => (
  <AppLayout>
    <div className="max-w-3xl mx-auto px-6 py-12 space-y-8">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <ClipboardList className="w-5 h-5" />
          <h1 className="text-2xl font-bold tracking-tight text-foreground font-display">Cadastros</h1>
        </div>
        <p className="text-muted-foreground text-sm">Gerencie as opções e configurações dos formulários.</p>
      </header>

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
    </div>
  </AppLayout>
);

export default Cadastros;
