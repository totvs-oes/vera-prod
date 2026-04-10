import { ClipboardList } from "lucide-react";

const Cadastros = () => {
  return (
    <div className="max-w-5xl mx-auto px-6 py-12 space-y-8">
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-primary">
          <ClipboardList className="w-5 h-5" />
          <h1 className="text-2xl font-bold tracking-tight text-foreground font-display">
            Cadastros
          </h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Gerencie os cadastros do sistema.
        </p>
      </header>

      <div className="glass-card p-8 flex items-center justify-center min-h-[300px]">
        <p className="text-muted-foreground text-sm font-display">
          Em construção...
        </p>
      </div>
    </div>
  );
};

export default Cadastros;
