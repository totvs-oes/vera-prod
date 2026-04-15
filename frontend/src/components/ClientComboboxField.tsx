import { useState, useEffect, useRef } from "react";
import { Building2, Loader2, Search, Plus, Check, ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { apiSearchClients, apiLookupCNPJ, apiCreateClient } from "@/lib/api";
import { toast } from "@/hooks/use-toast";

interface Props {
  value: string;
  onChange: (name: string) => void;
}

const inputCls =
  "w-full h-9 rounded-md border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring";

// ── New Client Modal ──────────────────────────────────────────────────────────

function NewClientModal({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (name: string) => void;
}) {
  const [name, setName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [cnpjLoading, setCnpjLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setName(""); setCnpj(""); }
  }, [open]);

  const formatCNPJ = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 14);
    return d
      .replace(/^(\d{2})(\d)/, "$1.$2")
      .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  };

  const handleCNPJLookup = async () => {
    const digits = cnpj.replace(/\D/g, "");
    if (digits.length !== 14) { toast({ title: "CNPJ inválido", description: "Informe 14 dígitos.", variant: "destructive" }); return; }
    setCnpjLoading(true);
    try {
      const data = await apiLookupCNPJ(digits);
      const found = data.name ?? data.razaoSocial ?? data.nomeFantasia ?? "";
      if (found) setName(found);
    } catch (err: any) {
      toast({ title: "CNPJ não encontrado", description: err.message, variant: "destructive" });
    } finally {
      setCnpjLoading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) { toast({ title: "Nome obrigatório", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const client = await apiCreateClient({ name: name.trim(), cnpj: cnpj.replace(/\D/g, "") || undefined });
      toast({ title: "Cliente cadastrado!", description: client.name });
      onCreated(client.name);
      onOpenChange(false);
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-base flex items-center gap-2">
            <Building2 className="w-4 h-4 text-primary" /> Novo Cliente
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 pt-1">
          <div>
            <label className="block text-xs text-muted-foreground mb-1">CNPJ (opcional)</label>
            <div className="flex gap-2">
              <input
                className={cn(inputCls, "flex-1")}
                value={cnpj}
                onChange={(e) => setCnpj(formatCNPJ(e.target.value))}
                placeholder="XX.XXX.XXX/XXXX-XX"
                onKeyDown={(e) => e.key === "Enter" && handleCNPJLookup()}
              />
              <button
                type="button"
                onClick={handleCNPJLookup}
                disabled={cnpjLoading || cnpj.replace(/\D/g, "").length !== 14}
                className="flex items-center gap-1.5 px-3 h-9 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50 transition-colors shrink-0"
              >
                {cnpjLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Buscar
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs text-muted-foreground mb-1">Nome *</label>
            <input
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Razão social ou nome fantasia"
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
              autoFocus
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="px-4 py-1.5 rounded-md border border-border text-xs text-muted-foreground hover:bg-muted transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !name.trim()}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50 hover:bg-primary/90 transition-colors"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Cadastrar
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Client Combobox Field ─────────────────────────────────────────────────────

export function ClientComboboxField({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [clients, setClients] = useState<{ id: string; name: string; cnpj: string | null }[]>([]);
  const [searching, setSearching] = useState(false);
  const [newClientModal, setNewClientModal] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      setSearching(true);
      try { setClients(await apiSearchClients(query)); } catch { } finally { setSearching(false); }
    }, 200);
    return () => clearTimeout(t);
  }, [query, open]);

  const handleSelect = (name: string) => {
    onChange(name);
    setOpen(false);
    setQuery("");
  };

  return (
    <>
      <div ref={ref} className="relative">
        <div className="relative">
          <input
            className={cn(inputCls, "pr-8")}
            value={open ? query : value}
            placeholder="Buscar ou selecionar cliente..."
            onFocus={() => { setOpen(true); setQuery(""); }}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          />
          {searching
            ? <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground animate-spin" />
            : <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          }
        </div>

        {open && (
          <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-md shadow-lg max-h-52 overflow-y-auto">
            {clients.map((c) => (
              <button
                key={c.id}
                type="button"
                onMouseDown={() => handleSelect(c.name)}
                className={cn(
                  "w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-muted transition-colors",
                  value === c.name && "font-medium text-primary"
                )}
              >
                <span className="flex-1 truncate">{c.name}</span>
                {c.cnpj && <span className="text-[10px] text-muted-foreground shrink-0">{c.cnpj}</span>}
                {value === c.name && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
              </button>
            ))}
            {!searching && clients.length === 0 && (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                {query ? "Nenhum cliente encontrado" : "Digite para buscar"}
              </p>
            )}
          </div>
        )}

        <p className="mt-1.5 text-[11px] text-muted-foreground">
          Seu cliente não está na lista?{" "}
          <button
            type="button"
            className="text-primary underline underline-offset-2 hover:opacity-80 transition-opacity"
            onClick={() => { setOpen(false); setNewClientModal(true); }}
          >
            Clique aqui para adicionar
          </button>
        </p>
      </div>

      <NewClientModal
        open={newClientModal}
        onOpenChange={setNewClientModal}
        onCreated={(name) => onChange(name)}
      />
    </>
  );
}
