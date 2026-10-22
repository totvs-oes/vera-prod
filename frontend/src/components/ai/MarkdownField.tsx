import { useState, useMemo } from "react";
import { Eye, Pencil } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
}

// Escapa HTML para não injetar marcação vinda do usuário no preview.
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Renderizador mínimo de Markdown: negrito (**), itálico (*), listas (- / 1.) e quebras de linha.
// Proposital: cobre só o que o campo precisa, sem dependência externa.
function renderMarkdown(src: string): string {
  const inline = (line: string) =>
    escapeHtml(line)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<em>$2</em>");

  const lines = src.split(/\r?\n/);
  const html: string[] = [];
  let list: "ul" | "ol" | null = null;

  const closeList = () => {
    if (list) {
      html.push(`</${list}>`);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    const ol = line.match(/^\s*\d+\.\s+(.*)$/);
    if (ul) {
      if (list !== "ul") {
        closeList();
        html.push('<ul class="list-disc pl-5 space-y-0.5">');
        list = "ul";
      }
      html.push(`<li>${inline(ul[1])}</li>`);
    } else if (ol) {
      if (list !== "ol") {
        closeList();
        html.push('<ol class="list-decimal pl-5 space-y-0.5">');
        list = "ol";
      }
      html.push(`<li>${inline(ol[1])}</li>`);
    } else if (line === "") {
      closeList();
    } else {
      closeList();
      html.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  return html.join("");
}

const MarkdownField = ({ value, onChange, placeholder, rows = 4, disabled }: Props) => {
  const [preview, setPreview] = useState(false);
  const rendered = useMemo(() => renderMarkdown(value), [value]);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground">
          Markdown: <code>**negrito**</code>, <code>- lista</code>, <code>1. numerada</code>
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs gap-1.5"
          onClick={() => setPreview((p) => !p)}
        >
          {preview ? <Pencil className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {preview ? "Editar" : "Pré-visualizar"}
        </Button>
      </div>
      {preview ? (
        <div
          className="prose prose-sm max-w-none min-h-[6rem] rounded-md border border-border bg-muted/40 px-3 py-2 text-sm leading-relaxed [&_p]:my-1"
          dangerouslySetInnerHTML={{ __html: rendered || '<p class="text-muted-foreground">Nada para exibir.</p>' }}
        />
      ) : (
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          disabled={disabled}
          className="bg-muted border-border text-sm"
        />
      )}
    </div>
  );
};

export default MarkdownField;
