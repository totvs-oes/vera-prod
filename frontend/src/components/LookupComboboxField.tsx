import { useState, useEffect, useRef } from "react";
import { Loader2, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiGetLookup } from "@/lib/api";

interface Props {
  type: string;
  value: string;
  onChange: (name: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

const inputCls =
  "w-full h-9 rounded-md border border-border bg-muted px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed";

export function LookupComboboxField({ type, value, onChange, placeholder = "Buscar ou selecionar...", disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    setLoading(true);
    apiGetLookup(type)
      .then((items) => setOptions(items.map((i) => i.label)))
      .catch(() => setOptions([]))
      .finally(() => setLoading(false));
  }, [type]);

  const filtered = query
    ? options.filter((o) => o.toLowerCase().includes(query.toLowerCase()))
    : options;

  const handleSelect = (name: string) => {
    onChange(name);
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <input
          className={cn(inputCls, "pr-8")}
          value={open ? query : value}
          placeholder={placeholder}
          disabled={disabled}
          onFocus={() => { setOpen(true); setQuery(""); }}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        />
        {loading
          ? <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground animate-spin" />
          : <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
        }
      </div>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-md shadow-lg max-h-52 overflow-y-auto">
          {filtered.map((name) => (
            <button
              key={name}
              type="button"
              onMouseDown={() => handleSelect(name)}
              className={cn(
                "w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-muted transition-colors",
                value === name && "font-medium text-primary"
              )}
            >
              <span className="flex-1 truncate">{name}</span>
              {value === name && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
            </button>
          ))}
          {!loading && filtered.length === 0 && (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              {query ? "Nenhuma unidade encontrada" : "Nenhuma unidade cadastrada"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
