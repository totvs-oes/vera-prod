import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import RPACalculatorForm from "@/components/RPACalculatorForm";
import AICalculatorForm from "@/components/AICalculatorForm";
import { Bot, BrainCircuit } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: "rpa" | "ai" | null;
  pendingEdit?: { inputs: any; id: string } | null;
  onSaved?: () => void;
}

export function EstimateFormSheet({ open, onOpenChange, type, pendingEdit, onSaved }: Props) {
  const handleSaved = () => {
    onSaved?.();
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[95vw] xl:max-w-[80vw] overflow-y-auto p-0"
      >
        <SheetHeader className="px-6 pt-6 pb-2 border-b border-border sticky top-0 bg-background z-10">
          <SheetTitle className="font-display flex items-center gap-2 text-base">
            {type === "ai" ? (
              <><BrainCircuit className="w-4 h-4 text-accent" /> LYNN — Inteligência Artificial</>
            ) : (
              <><Bot className="w-4 h-4 text-primary" /> Automação RPA</>
            )}
            {pendingEdit && (
              <span className="ml-2 text-xs font-normal text-muted-foreground">(editando)</span>
            )}
          </SheetTitle>
        </SheetHeader>

        <div className="px-6 py-4">
          {type === "rpa" && (
            <RPACalculatorForm
              pendingEdit={pendingEdit as any}
              onSaved={handleSaved}
            />
          )}
          {type === "ai" && (
            <AICalculatorForm
              pendingEdit={pendingEdit as any}
              onSaved={handleSaved}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
