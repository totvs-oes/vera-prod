import { HardHat } from "lucide-react";
import AppLayout from "@/components/AppLayout";

const BusinessCase = () => (
  <AppLayout>
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-6">
      <HardHat className="w-12 h-12 text-primary opacity-60" />
      <h1 className="text-2xl font-bold font-display text-foreground">Business Case</h1>
      <p className="text-muted-foreground text-sm max-w-xs">
        Esta página está em construção. Em breve estará disponível.
      </p>
    </div>
  </AppLayout>
);

export default BusinessCase;
