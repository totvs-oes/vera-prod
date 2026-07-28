import { useState } from "react";
import { Building2, FolderOpen, Bot, ListChecks, Monitor, User, Settings, X, Plug, Link } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ClientComboboxField } from "@/components/ClientComboboxField";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import ParameterCard from "@/components/ParameterCard";
import { AIInputs, PADRAO_ERP_OPTIONS } from "@/lib/ai-calculator";
import { useLookup } from "@/hooks/useLookup";

interface Props {
  inputs: AIInputs;
  update: <K extends keyof AIInputs>(key: K, value: AIInputs[K]) => void;
}

const toTitleCase = (str: string) => str.replace(/\b\w/g, (c) => c.toUpperCase());

const parseSistemas = (value: string): string[] =>
  value ? value.split(",").map((s) => s.trim()).filter(Boolean) : [];

const AIBasicInfoSection = ({ inputs, update }: Props) => {
  const [areaOpen, setAreaOpen] = useState(false);
  const [sistemaOpen, setSistemaOpen] = useState(false);
  const { items: areaItems } = useLookup("area");
  const { items: sistemaItems } = useLookup("sistema");

  const selectedSistemas = parseSistemas(inputs.sistemasUtilizados);

  const toggleSistema = (label: string) => {
    const current = parseSistemas(inputs.sistemasUtilizados);
    const updated = current.includes(label)
      ? current.filter((s) => s !== label)
      : [...current, label];
    update("sistemasUtilizados", updated.join(", "));
  };

  const removeSistema = (label: string) => {
    const updated = parseSistemas(inputs.sistemasUtilizados).filter((s) => s !== label);
    update("sistemasUtilizados", updated.join(", "));
  };

  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <ParameterCard icon={<Building2 className="w-4 h-4" />} title="Cliente">
        <ClientComboboxField
          value={inputs.cliente}
          onChange={(id, name) => { update("clienteId", id); update("cliente", name); }}
        />
      </ParameterCard>

      <ParameterCard icon={<FolderOpen className="w-4 h-4" />} title="Área / Departamento">
        <Popover open={areaOpen} onOpenChange={setAreaOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={areaOpen}
              className="w-full justify-between bg-muted border-border font-normal"
            >
              {inputs.area || "Selecione..."}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[--radix-popover-trigger-width] p-0 z-50 bg-popover" align="start">
            <Command>
              <CommandInput placeholder="Buscar área..." />
              <CommandList>
                <CommandEmpty className="py-3 text-center text-xs text-muted-foreground">
                  Nenhuma área encontrada.
                </CommandEmpty>
                <CommandGroup className="max-h-60 overflow-y-auto">
                  {areaItems.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={item.label}
                      onSelect={() => {
                        update("area", item.label);
                        setAreaOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          inputs.area === item.label ? "opacity-100" : "opacity-0"
                        )}
                      />
                      {item.label}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </ParameterCard>

      <ParameterCard icon={<User className="w-4 h-4" />} title="Responsável">
        <Input
          value={inputs.responsavel}
          readOnly
          placeholder="Nome do responsável"
          className="bg-muted border-border cursor-default"
        />
      </ParameterCard>

      <ParameterCard icon={<Bot className="w-4 h-4" />} title="Nome do Agente de IA">
        <Input
          value={inputs.nomeAgente}
          onChange={(e) => update("nomeAgente", e.target.value)}
          placeholder="Nome identificador do agente"
          className="bg-muted border-border"
        />
      </ParameterCard>

      <ParameterCard icon={<Monitor className="w-4 h-4" />} title="Sistemas Utilizados">
        <div className="space-y-2">
          <Popover open={sistemaOpen} onOpenChange={setSistemaOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={sistemaOpen}
                className="w-full justify-between bg-muted border-border font-normal"
              >
                {selectedSistemas.length > 0
                  ? `${selectedSistemas.length} selecionado${selectedSistemas.length > 1 ? "s" : ""}`
                  : "Selecione..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0 z-50 bg-popover" align="start">
              <Command>
                <CommandInput placeholder="Buscar sistema..." />
                <CommandList>
                  <CommandEmpty className="py-3 text-center text-xs text-muted-foreground">
                    Nenhum sistema encontrado.
                  </CommandEmpty>
                  <CommandGroup className="max-h-60 overflow-y-auto">
                    {sistemaItems.map((item) => (
                      <CommandItem
                        key={item.id}
                        value={item.label}
                        onSelect={() => toggleSistema(item.label)}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            selectedSistemas.includes(item.label) ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {item.label}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          {selectedSistemas.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedSistemas.map((s) => (
                <Badge key={s} variant="secondary" className="text-xs gap-1 pr-1">
                  {s}
                  <button
                    onClick={() => removeSistema(s)}
                    className="ml-0.5 hover:text-destructive transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>
      </ParameterCard>

      <ParameterCard icon={<Plug className="w-4 h-4" />} title="Cliente Já Possui As APIs? Se Sim, Quais?">
        <Textarea
          value={inputs.clienteJaPossuiApis}
          onChange={(e) => update("clienteJaPossuiApis", e.target.value)}
          placeholder="Ex: Sim — API REST do SAP e API do Salesforce já disponíveis..."
          className="bg-muted border-border min-h-[110px]"
        />
      </ParameterCard>

      <ParameterCard icon={<Link className="w-4 h-4" />} title="Link da Especificação Funcional">
        <Input
          value={inputs.linkEspecificacao}
          onChange={(e) => update("linkEspecificacao", e.target.value)}
          placeholder="https://..."
          className="bg-muted border-border"
        />
      </ParameterCard>

      <ParameterCard icon={<Settings className="w-4 h-4" />} title="Padrão do ERP?">
        <Select value={inputs.padraoERP} onValueChange={(v) => update("padraoERP", v)}>
          <SelectTrigger className="bg-muted border-border">
            <SelectValue placeholder="Selecione..." />
          </SelectTrigger>
          <SelectContent>
            {PADRAO_ERP_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ParameterCard>

      <div className="sm:col-span-2">
        <ParameterCard icon={<ListChecks className="w-4 h-4" />} title="Passo a Passo do Processo">
          <Textarea
            value={inputs.passoAPasso}
            onChange={(e) => update("passoAPasso", e.target.value)}
            placeholder="Descreva o passo a passo do processo..."
            className="bg-muted border-border min-h-[160px]"
          />
        </ParameterCard>
      </div>
    </div>
  );
};

export default AIBasicInfoSection;
