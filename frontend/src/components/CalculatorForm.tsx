import { useState } from "react";
import {
  Layers,
  Monitor,
  Link,
  Shield,
  Database,
  Palette,
  Users,
  HardDrive,
  TestTube,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ParameterCard from "./ParameterCard";
import ResultsPanel from "./ResultsPanel";
import {
  CalculatorInputs,
  calculateHours,
  PRODUCT_TYPES,
  DB_OPTIONS,
  DESIGN_OPTIONS,
  VOLUME_OPTIONS,
} from "@/lib/calculator";

const defaultInputs: CalculatorInputs = {
  productType: "webapp",
  screens: 5,
  integrations: 1,
  hasAuth: true,
  dbComplexity: "medium",
  designComplexity: "moderate",
  users: 1000,
  dataVolume: "small",
  hasTesting: true,
};

const CalculatorForm = () => {
  const [inputs, setInputs] = useState<CalculatorInputs>(defaultInputs);
  const breakdown = calculateHours(inputs);

  const update = <K extends keyof CalculatorInputs>(
    key: K,
    value: CalculatorInputs[K]
  ) => setInputs((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      {/* Parameters Column */}
      <div className="lg:col-span-2 grid sm:grid-cols-2 gap-4">
        <ParameterCard icon={<Layers className="w-4 h-4" />} title="Tipo de Produto">
          <Select value={inputs.productType} onValueChange={(v) => update("productType", v)}>
            <SelectTrigger className="bg-muted border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRODUCT_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ParameterCard>

        <ParameterCard icon={<Monitor className="w-4 h-4" />} title="Número de Telas">
          <div className="space-y-2">
            <Slider
              value={[inputs.screens]}
              onValueChange={([v]) => update("screens", v)}
              min={1}
              max={50}
              step={1}
              className="py-2"
            />
            <div className="flex justify-between text-xs text-muted-foreground font-display">
              <span>1</span>
              <span className="text-primary font-semibold text-sm">{inputs.screens}</span>
              <span>50</span>
            </div>
          </div>
        </ParameterCard>

        <ParameterCard icon={<Link className="w-4 h-4" />} title="Integrações Externas">
          <div className="space-y-2">
            <Slider
              value={[inputs.integrations]}
              onValueChange={([v]) => update("integrations", v)}
              min={0}
              max={15}
              step={1}
              className="py-2"
            />
            <div className="flex justify-between text-xs text-muted-foreground font-display">
              <span>0</span>
              <span className="text-primary font-semibold text-sm">{inputs.integrations}</span>
              <span>15</span>
            </div>
          </div>
        </ParameterCard>

        <ParameterCard icon={<Database className="w-4 h-4" />} title="Complexidade do Banco">
          <Select value={inputs.dbComplexity} onValueChange={(v) => update("dbComplexity", v)}>
            <SelectTrigger className="bg-muted border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DB_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ParameterCard>

        <ParameterCard icon={<Palette className="w-4 h-4" />} title="Complexidade do Design">
          <Select value={inputs.designComplexity} onValueChange={(v) => update("designComplexity", v)}>
            <SelectTrigger className="bg-muted border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DESIGN_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ParameterCard>

        <ParameterCard icon={<Users className="w-4 h-4" />} title="Usuários Esperados">
          <div className="space-y-2">
            <Slider
              value={[inputs.users]}
              onValueChange={([v]) => update("users", v)}
              min={100}
              max={100000}
              step={100}
              className="py-2"
            />
            <div className="flex justify-between text-xs text-muted-foreground font-display">
              <span>100</span>
              <span className="text-primary font-semibold text-sm">
                {inputs.users >= 1000 ? `${(inputs.users / 1000).toFixed(inputs.users % 1000 === 0 ? 0 : 1)}k` : inputs.users}
              </span>
              <span>100k</span>
            </div>
          </div>
        </ParameterCard>

        <ParameterCard icon={<HardDrive className="w-4 h-4" />} title="Volume de Dados">
          <Select value={inputs.dataVolume} onValueChange={(v) => update("dataVolume", v)}>
            <SelectTrigger className="bg-muted border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VOLUME_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ParameterCard>

        <ParameterCard icon={<Shield className="w-4 h-4" />} title="Opcionais">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="auth" className="text-sm text-secondary-foreground cursor-pointer">
                Autenticação
              </Label>
              <Switch
                id="auth"
                checked={inputs.hasAuth}
                onCheckedChange={(v) => update("hasAuth", v)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="testing" className="text-sm text-secondary-foreground cursor-pointer flex items-center gap-1.5">
                <TestTube className="w-3.5 h-3.5 text-primary/70" />
                Testes/QA (25%)
              </Label>
              <Switch
                id="testing"
                checked={inputs.hasTesting}
                onCheckedChange={(v) => update("hasTesting", v)}
              />
            </div>
          </div>
        </ParameterCard>
      </div>

      {/* Results Column */}
      <div className="lg:col-span-1">
        <div className="lg:sticky lg:top-8">
          <ResultsPanel breakdown={breakdown} />
        </div>
      </div>
    </div>
  );
};

export default CalculatorForm;
