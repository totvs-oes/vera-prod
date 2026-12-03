import { useEffect, useState } from "react";
import { Loader2, Presentation } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SECOES_APRESENTACAO, todasSecoes, type SecaoApresentacao, type SecoesSelecionadas } from "@/lib/apresentacao-html";

// Última seleção fica lembrada neste navegador (conveniência; sem ela, tudo vem marcado).
const STORAGE_KEY = "vera-apresentacao-secoes";

function lerSelecao(): SecoesSelecionadas {
  try {
    const salvo = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (salvo && typeof salvo === "object") return { ...todasSecoes(), ...salvo };
  } catch { /* storage indisponível */ }
  return todasSecoes();
}

function salvarSelecao(secoes: SecoesSelecionadas) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(secoes)); } catch { /* storage indisponível */ }
}

export function ApresentacaoDialog({ open, onOpenChange, clienteName, gerando, onGerar }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clienteName: string;
  gerando: boolean;
  onGerar: (secoes: SecoesSelecionadas) => void;
}) {
  const [secoes, setSecoes] = useState<SecoesSelecionadas>(todasSecoes);

  useEffect(() => { if (open) setSecoes(lerSelecao()); }, [open]);

  const toggle = (key: SecaoApresentacao, value: boolean) =>
    setSecoes(prev => ({ ...prev, [key]: value }));

  const todasMarcadas = SECOES_APRESENTACAO.every(s => secoes[s.key]);
  // Premissas técnicas ficam dentro dos slides de automação.
  const desabilitada = (key: SecaoApresentacao) => key === "premissasTecnicas" && !secoes.automacoes;
  const algumBloco = SECOES_APRESENTACAO.some(s => secoes[s.key] && !desabilitada(s.key));

  const gerar = () => {
    salvarSelecao(secoes);
    onGerar({ ...secoes, premissasTecnicas: secoes.premissasTecnicas && secoes.automacoes });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Presentation className="w-4 h-4 text-primary" />
            Gerar apresentação
          </DialogTitle>
          <DialogDescription>
            Escolha os blocos que vão entrar na apresentação de <strong className="text-foreground">{clienteName}</strong>.
            São usadas apenas as estimativas ativas.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1">
          <label className="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-xs font-semibold text-muted-foreground cursor-pointer hover:bg-muted/50">
            <Checkbox
              checked={todasMarcadas}
              onCheckedChange={(v) => setSecoes(v === true ? todasSecoes() : (Object.fromEntries(SECOES_APRESENTACAO.map(s => [s.key, false])) as SecoesSelecionadas))}
            />
            Marcar todos
          </label>
          <div className="h-px bg-border my-1" />
          {SECOES_APRESENTACAO.map(s => {
            const off = desabilitada(s.key);
            return (
              <label
                key={s.key}
                className={`flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm ${off ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:bg-muted/50"} ${s.key === "premissasTecnicas" ? "pl-8" : ""}`}
              >
                <Checkbox
                  checked={secoes[s.key] && !off}
                  disabled={off}
                  onCheckedChange={(v) => toggle(s.key, v === true)}
                />
                {s.label}
              </label>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={gerando}>Cancelar</Button>
          <Button onClick={gerar} disabled={gerando || !algumBloco}>
            {gerando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Gerar HTML
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
