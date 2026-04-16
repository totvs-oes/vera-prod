import { useState, useEffect } from "react";
import { Building2, Loader2, Search, Plus, Users, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { apiLookupCNPJ, apiCreateClient, ClientContact } from "@/lib/api";
import { toast } from "@/hooks/use-toast";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (name: string) => void;
}

const inputCls =
  "w-full h-8 rounded-md border border-border bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring";

const formatCNPJ = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[11px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">{label}</label>
      {children}
    </div>
  );
}

export function ClientFormModal({ open, onOpenChange, onCreated }: Props) {
  const [tab, setTab] = useState<"info" | "contatos">("info");
  const [cnpj, setCnpj] = useState("");
  const [name, setName] = useState("");
  const [nomeFantasia, setNomeFantasia] = useState("");
  const [contacts, setContacts] = useState<ClientContact[]>([]);
  const [contactForm, setContactForm] = useState<ClientContact>({ nome: "", email: "", area: "" });
  const [cnpjLoading, setCnpjLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTab("info");
      setCnpj("");
      setName("");
      setNomeFantasia("");
      setContacts([]);
      setContactForm({ nome: "", email: "", area: "" });
    }
  }, [open]);

  const handleCNPJLookup = async () => {
    const digits = cnpj.replace(/\D/g, "");
    if (digits.length !== 14) {
      toast({ title: "CNPJ inválido", description: "Informe 14 dígitos.", variant: "destructive" });
      return;
    }
    setCnpjLoading(true);
    try {
      const data = await apiLookupCNPJ(digits);
      const razao = data.razaoSocial ?? data.name ?? "";
      const fantasia = data.nomeFantasia ?? "";
      if (razao) setName(razao);
      if (fantasia) setNomeFantasia(fantasia);
    } catch (err: any) {
      toast({ title: "CNPJ não encontrado", description: err.message, variant: "destructive" });
    } finally {
      setCnpjLoading(false);
    }
  };

  const handleAddContact = () => {
    if (!contactForm.nome.trim()) {
      toast({ title: "Nome do contato é obrigatório", variant: "destructive" });
      return;
    }
    setContacts(prev => [...prev, { ...contactForm }]);
    setContactForm({ nome: "", email: "", area: "" });
  };

  const handleRemoveContact = (i: number) => {
    setContacts(prev => prev.filter((_, j) => j !== i));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast({ title: "Razão Social é obrigatória", variant: "destructive" });
      setTab("info");
      return;
    }
    setSaving(true);
    try {
      const client = await apiCreateClient({
        name: name.trim(),
        cnpj: cnpj.replace(/\D/g, "") || undefined,
        nomeFantasia: nomeFantasia.trim() || undefined,
        contacts: contacts.length > 0 ? contacts : undefined,
      });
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
      <DialogContent className="max-w-2xl flex flex-col p-0 gap-0" style={{ maxHeight: "90vh" }}>
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
          <DialogTitle className="text-base flex items-center gap-2">
            <Building2 className="w-4 h-4 text-primary" />
            Novo Cliente
          </DialogTitle>
        </DialogHeader>

        {/* Tabs */}
        <div className="flex border-b border-border px-5 shrink-0">
          {(["info", "contatos"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "px-3 py-2 text-xs font-medium border-b-2 -mb-px transition-colors",
                tab === t
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {t === "info" ? "Informações" : "Contatos"}
              {t === "contatos" && contacts.length > 0 && (
                <span className="ml-1.5 text-[10px] bg-primary/10 text-primary px-1 rounded-full">
                  {contacts.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">

          {/* ── aba informações ── */}
          {tab === "info" && (
            <>
              <Field label="CNPJ (opcional)">
                <div className="flex gap-2">
                  <input
                    className={cn(inputCls, "flex-1")}
                    value={cnpj}
                    onChange={e => setCnpj(formatCNPJ(e.target.value))}
                    placeholder="XX.XXX.XXX/XXXX-XX"
                    onKeyDown={e => e.key === "Enter" && handleCNPJLookup()}
                  />
                  <button
                    type="button"
                    onClick={handleCNPJLookup}
                    disabled={cnpjLoading || cnpj.replace(/\D/g, "").length !== 14}
                    className="flex items-center gap-1.5 px-3 h-8 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
                  >
                    {cnpjLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    Buscar
                  </button>
                </div>
              </Field>

              <Field label="Razão Social *">
                <input
                  className={inputCls}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Razão social da empresa"
                  autoFocus
                />
              </Field>

              <Field label="Nome Fantasia">
                <input
                  className={inputCls}
                  value={nomeFantasia}
                  onChange={e => setNomeFantasia(e.target.value)}
                  placeholder="Nome fantasia (opcional)"
                />
              </Field>
            </>
          )}

          {/* ── aba contatos ── */}
          {tab === "contatos" && (
            <>
              {/* Form para adicionar contato */}
              <div className="space-y-3 p-4 rounded-lg border border-border bg-muted/20">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Adicionar contato</p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-muted-foreground mb-1">Nome *</label>
                    <input
                      className={inputCls}
                      value={contactForm.nome}
                      onChange={e => setContactForm(p => ({ ...p, nome: e.target.value }))}
                      placeholder="Nome completo"
                      onKeyDown={e => e.key === "Enter" && handleAddContact()}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-muted-foreground mb-1">E-mail</label>
                    <input
                      className={inputCls}
                      value={contactForm.email}
                      onChange={e => setContactForm(p => ({ ...p, email: e.target.value }))}
                      placeholder="email@empresa.com"
                      type="email"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-muted-foreground mb-1">Área</label>
                    <input
                      className={inputCls}
                      value={contactForm.area}
                      onChange={e => setContactForm(p => ({ ...p, area: e.target.value }))}
                      placeholder="TI, Operações..."
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddContact}
                  className="flex items-center gap-1.5 px-3 h-8 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar contato
                </button>
              </div>

              {/* Lista de contatos */}
              {contacts.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  Nenhum contato cadastrado
                </div>
              ) : (
                <div className="space-y-2">
                  {contacts.map((c, i) => (
                    <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-md border border-border bg-background group">
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <span className="text-[11px] font-semibold text-primary">
                          {c.nome.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{c.nome}</p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {[c.email, c.area].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveContact(i)}
                        className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-rose-500 transition-all"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-border shrink-0">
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
