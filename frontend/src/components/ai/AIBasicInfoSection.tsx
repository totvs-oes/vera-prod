import { useState } from "react";
import { Building2, FolderOpen, Bot, ListChecks, Monitor, User, Settings } from "lucide-react";
import { Input } from "@/components/ui/input";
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

const AIBasicInfoSection = ({ inputs, update }: Props) => {
  const [areaOpen, setAreaOpen] = useState(false);
  const [sistemaOpen, setSistemaOpen] = useState(false);
  const { items: areaItems } = useLookup("area");
  const { items: sistemaItems } = useLookup("sistema");

  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <ParameterCard icon={<Building2 className="w-4 h-4" />} title="Cliente">
        <Input
          value={inputs.cliente}
          onChange={(e) => update("cliente", e.target.value)}
          onBlur={(e) => update("cliente", toTitleCase(e.target.value.trim()))}
          placeholder="Nome do cliente"
          className="bg-muted border-border"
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
        <Popover open={sistemaOpen} onOpenChange={setSistemaOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={sistemaOpen}
              className="w-full justify-between bg-muted border-border font-normal"
            >
              {inputs.sistemasUtilizados || "Selecione..."}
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
                      onSelect={() => {
                        update("sistemasUtilizados", item.label);
                        setSistemaOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          inputs.sistemasUtilizados === item.label ? "opacity-100" : "opacity-0"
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
            className="bg-muted border-border min-h-[100px]"
          />
        </ParameterCard>
      </div>
    </div>
  );
};

export default AIBasicInfoSection;
