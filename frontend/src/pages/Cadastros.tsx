import { useState, useEffect, useRef } from "react";
import { ClipboardList, Plus, Trash2, Loader2, Save } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import {
  LookupItem,
  AppSetting,
  apiGetLookup,
  apiCreateLookup,
  apiDeleteLookup,
  apiGetSettings,
  apiUpdateSetting,
} from "@/lib/api";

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
    try {
      setItems(await apiGetLookup(type));
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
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
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: LookupItem) => {
    setDeletingId(item.id);
    try {
      await apiDeleteLookup(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      toast({ title: "Removido", description: `"${item.label}" foi removido.` });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder="Novo item..."
          className="bg-muted border-border max-w-sm"
          disabled={saving}
        />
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
              <button
                onClick={() => handleDelete(item)}
                disabled={deletingId === item.id}
                className="text-muted-foreground hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
              >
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

function SettingsSection() {
  const [settings, setSettings] = useState<AppSetting[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    apiGetSettings()
      .then((rows) => {
        setSettings(rows);
        const map: Record<string, string> = {};
        rows.forEach((r) => { map[r.key] = r.value; });
        setValues(map);
      })
      .catch(() => toast({ title: "Erro", description: "Falha ao carregar configurações.", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (key: string) => {
    const value = values[key];
    if (value === undefined || value.trim() === "") return;
    setSavingKey(key);
    try {
      await apiUpdateSetting(key, value.trim());
      toast({ title: "Salvo!", description: "Configuração atualizada." });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setSavingKey(null);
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
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground pb-2">
        Valores padrão preenchidos pelo botão <strong>"Preencher Campos"</strong> nas estimativas.
      </p>
      {settings.map((s) => (
        <div key={s.key} className="flex items-center gap-3">
          <label className="text-sm text-foreground w-52 shrink-0">{s.label}</label>
          <Input
            type="number"
            value={values[s.key] ?? ""}
            onChange={(e) => setValues((prev) => ({ ...prev, [s.key]: e.target.value }))}
            onKeyDown={(e) => e.key === "Enter" && handleSave(s.key)}
            className="bg-muted border-border w-32"
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleSave(s.key)}
            disabled={savingKey === s.key}
            className="text-xs"
          >
            {savingKey === s.key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span className="ml-1.5">Salvar</span>
          </Button>
        </div>
      ))}
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────────

const Cadastros = () => {
  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-6 py-12 space-y-8">
        <header className="space-y-1">
          <div className="flex items-center gap-2 text-primary">
            <ClipboardList className="w-5 h-5" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground font-display">
              Cadastros
            </h1>
          </div>
          <p className="text-muted-foreground text-sm">
            Gerencie as opções e configurações dos formulários.
          </p>
        </header>

        <div className="glass-card p-6">
          <Tabs defaultValue="area">
            <TabsList className="mb-6">
              {LOOKUP_TABS.map((t) => (
                <TabsTrigger key={t.key} value={t.key} className="font-display text-xs">
                  {t.label}
                </TabsTrigger>
              ))}
              <TabsTrigger value="config" className="font-display text-xs">
                Configurações Padrão
              </TabsTrigger>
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
};

export default Cadastros;
