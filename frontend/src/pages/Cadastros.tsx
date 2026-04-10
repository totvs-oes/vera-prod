import { useState, useEffect, useRef } from "react";
import { ClipboardList, Plus, Trash2, Loader2 } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import {
  LookupItem,
  apiGetLookup,
  apiCreateLookup,
  apiDeleteLookup,
} from "@/lib/api";

const TABS = [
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

  useEffect(() => {
    fetchItems();
  }, [type]);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const data = await apiGetLookup(type);
      setItems(data);
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    const label = newLabel.trim();
    if (!label) return;

    // Verificação de duplicata no frontend antes de chamar a API
    const duplicate = items.some(
      (i) => i.label.toLowerCase() === label.toLowerCase()
    );
    if (duplicate) {
      toast({
        title: "Duplicado",
        description: `"${label}" já está cadastrado nesta categoria.`,
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const created = await apiCreateLookup(type, label);
      setItems((prev) => [...prev, created]);
      setNewLabel("");
      inputRef.current?.focus();
      toast({ title: "Cadastrado!", description: `"${label}" adicionado com sucesso.` });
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
      {/* Formulário de adição */}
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
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          <span className="ml-1.5">Adicionar</span>
        </Button>
      </div>

      {/* Lista */}
      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
          <Loader2 className="w-4 h-4 animate-spin" />
          Carregando...
        </div>
      ) : items.length === 0 ? (
        <p className="text-muted-foreground text-sm py-4">
          Nenhum item cadastrado ainda.
        </p>
      ) : (
        <div className="space-y-1.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/50 border border-border/50 group"
            >
              <span className="text-sm text-foreground">{item.label}</span>
              <button
                onClick={() => handleDelete(item)}
                disabled={deletingId === item.id}
                className="text-muted-foreground hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
              >
                {deletingId === item.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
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
            Gerencie as opções disponíveis nos formulários.
          </p>
        </header>

        <div className="glass-card p-6">
          <Tabs defaultValue="area">
            <TabsList className="mb-6">
              {TABS.map((t) => (
                <TabsTrigger key={t.key} value={t.key} className="font-display text-xs">
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>

            {TABS.map((t) => (
              <TabsContent key={t.key} value={t.key}>
                <LookupSection type={t.key} />
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </div>
    </AppLayout>
  );
};

export default Cadastros;
