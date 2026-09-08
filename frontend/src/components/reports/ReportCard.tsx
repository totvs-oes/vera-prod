import { useState } from 'react';
import { toast } from 'sonner';
import { Download, Loader2, LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  icon: LucideIcon;
  title: string;
  description: string;
  onDownload: () => Promise<void>;
}

// Card genérico de relatório — qualquer relatório novo na seção "Relatórios" usa esse mesmo
// componente, só trocando ícone/título/descrição e a função de geração do arquivo.
export function ReportCard({ icon: Icon, title, description, onDownload }: Props) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await onDownload();
    } catch (err: any) {
      toast.error(err?.message ?? 'Erro ao gerar relatório');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card p-4 space-y-3 flex flex-col">
      <div className="flex items-center gap-2">
        <span className="inline-flex p-2 rounded-lg bg-primary/10 shrink-0">
          <Icon className="w-4 h-4 text-primary" />
        </span>
        <p className="text-sm font-medium text-foreground">{title}</p>
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed flex-1">{description}</p>
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className={cn(
          'flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition-colors',
          'bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed'
        )}
      >
        {loading
          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
          : <Download className="w-3.5 h-3.5" />
        }
        {loading ? 'Gerando…' : 'Baixar XLSX'}
      </button>
    </div>
  );
}
