import { useState, useEffect } from "react";
import { Building2, Loader2, Search, Plus, Trash2, X } from "lucide-react";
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
  "w-full h-9 rounded-md border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring";

const formatCNPJ = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
};

export function ClientFormModal({ open, onOpenChange, onCreated }: Props) {
  const [cnpj, setCnpj] = useState("");
  const [name, setName] = useState("");
  const [nomeFantasia, setNomeFantasia] = useState("");
  const [contacts, setContacts] = useState<ClientContact[]>([]);
  const [contactForm, setContactForm] = useState<ClientContact>({ nome: "", email: "", area: "" });
  const [cnpjLoading, setCnpjLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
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

  const handleSave = async () => {
    if (!name.trim()) {
      toast({ title: "Nome (razão social) é obrigatório", variant: "destructive" });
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-base flex items-center gap-2">
            <Building2 className="w-4 h-4 text-primary" /> Novo Cliente
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 pt-1">
          {/* CNPJ */}
          <div>
            <label className="block text-xs text-muted-foreground mb-1">CNPJ (opcional)</label>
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
                className="flex items-center gap-1.5 px-3 h-9 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50 transition-colors shrink-0"
              >
                {cnpjLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Buscar
              </button>
            </div>
          </div>

          {/* Razão Social */}
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Razão Social *</label>
            <input
              className={inputCls}
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Razão social da empresa"
              autoFocus
            />
          </div>

          {/* Nome Fantasia */}
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Nome Fantasia</label>
            <input
              className={inputCls}
              value={nomeFantasia}
              onChange={e => setNomeFantasia(e.target.value)}
              placeholder="Nome fantasia (opcional)"
            />
          </div>

          {/* Contatos */}
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Contatos</label>
            <div className="grid grid-cols-3 gap-2 mb-2">
              <input
                className={inputCls}
                value={contactForm.nome}
                onChange={e => setContactForm(p => ({ ...p, nome: e.target.value }))}
                placeholder="Nome"
                onKeyDown={e => e.key === "Enter" && handleAddContact()}
              />
              <input
                className={inputCls}
                value={contactForm.email}
                onChange={e => setContactForm(p => ({ ...p, email: e.target.value }))}
                placeholder="E-mail"
              />
              <div className="flex gap-1">
                <input
                  className={cn(inputCls, "flex-1")}
                  value={contactForm.area}
                  onChange={e => setContactForm(p => ({ ...p, area: e.target.value }))}
                  placeholder="Área"
                />
                <button
                  type="button"
                  onClick={handleAddContact}
                  className="flex items-center justify-center w-9 h-9 rounded-md border border-border hover:bg-muted transition-colors shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {contacts.length > 0 && (
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {contacts.map((c, i) => (
                  <div key={i} className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-muted text-xs">
                    <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary font-medium shrink-0 text-[10px]">
                      {c.nome.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-medium truncate">{c.nome}</span>
                    {c.email && <span className="text-muted-foreground truncate">{c.email}</span>}
                    {c.area && <span className="text-muted-foreground truncate">{c.area}</span>}
                    <button
                      type="button"
                      onClick={() => setContacts(prev => prev.filter((_, j) => j !== i))}
                      className="ml-auto text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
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
