import { useState, useEffect, useRef } from "react";
import { Loader2, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiSearchClients } from "@/lib/api";
import { CardDetailModal } from "@/components/pipeline/CardDetailModal";
import { useAuth } from "@/context/AuthContext";

interface Props {
  value: string;
  onChange: (id: string | null, name: string) => void;
}

const inputCls =
  "w-full h-9 rounded-md border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring";

export function ClientComboboxField({ value, onChange }: Props) {
  const { user, can } = useAuth();
  // Adicionar cliente cria um card no Pipeline; o servidor exige 'incluir' no Pipeline.
  const canAddClient = user?.role === 'admin' || can('pipeline', 'write');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [clients, setClients] = useState<{ id: string; name: string; cnpj: string | null; nomeFantasia?: string | null }[]>([]);
  const [searching, setSearching] = useState(false);
  const [newClientModal, setNewClientModal] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // Evita que o blur limpe o campo logo após clicar num item da lista.
  const justSelectedRef = useRef(false);
  // Marca que o usuário digitou desde que focou (só aí o blur tenta casar/limpar).
  const dirtyRef = useRef(false);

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

  const handleSelect = (id: string, name: string) => {
    justSelectedRef.current = true;
    dirtyRef.current = false;
    onChange(id, name);
    setOpen(false);
    setQuery("");
  };

  // Ao sair do campo com texto digitado: casa exatamente com um cliente cadastrado (seleciona e
  // grava o id) ou, se não bater, limpa — assim o campo nunca fica com um nome solto sem vínculo.
  const resolveTyped = async (typed: string) => {
    const t = typed.trim();
    if (!t) { onChange(null, ""); return; }
    let list = clients;
    try { list = await apiSearchClients(t); } catch { list = clients; /* mantém a lista já carregada */ }
    const norm = (s: string) => s.trim().toLowerCase();
    const match = list.find(
      (c) => norm(c.name) === norm(t) || (c.nomeFantasia != null && norm(c.nomeFantasia) === norm(t))
    );
    onChange(match ? match.id : null, match ? match.name : "");
  };

  const handleBlur = () => {
    // Espera o onMouseDown de um item (handleSelect) rodar primeiro.
    setTimeout(() => {
      setOpen(false);
      if (justSelectedRef.current) { justSelectedRef.current = false; dirtyRef.current = false; return; }
      if (!dirtyRef.current) return; // focou e saiu sem digitar → mantém o valor atual
      const typed = query;
      dirtyRef.current = false;
      void resolveTyped(typed);
    }, 120);
  };

  return (
    <>
      <div ref={ref} className="relative">
        <div className="relative">
          <input
            className={cn(inputCls, "pr-8")}
            value={open ? query : value}
            placeholder="Buscar ou selecionar cliente..."
            onFocus={() => { setOpen(true); setQuery(""); dirtyRef.current = false; }}
            onChange={(e) => { setQuery(e.target.value); dirtyRef.current = true; }}
            onBlur={handleBlur}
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
                onMouseDown={() => handleSelect(c.id, c.name)}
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
          {canAddClient ? (
            <button
              type="button"
              className="text-primary underline underline-offset-2 hover:opacity-80 transition-opacity"
              onClick={() => { setOpen(false); setNewClientModal(true); }}
            >
              Clique aqui para adicionar
            </button>
          ) : (
            "Peça a alguém com acesso ao Pipeline para cadastrá-lo."
          )}
        </p>
      </div>

      {newClientModal && (
        <CardDetailModal
          card={null}
          onClose={() => setNewClientModal(false)}
          onCreated={(name, id) => { onChange(id ?? null, name); setNewClientModal(false); }}
        />
      )}
    </>
  );
}
