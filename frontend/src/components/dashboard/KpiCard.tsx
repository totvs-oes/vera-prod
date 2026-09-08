import { LucideIcon, Info } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export function formatBRL(n: number): string {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatInt(n: number): string {
  return Math.round(n).toLocaleString('pt-BR');
}

export function formatPct(n: number, digits = 1): string {
  return `${n.toFixed(digits)}%`;
}

export function formatMonths(n: number): string {
  return `${n.toFixed(1)} meses`;
}

export function formatFte(n: number): string {
  return `${n.toFixed(1)} FTEs`;
}

interface IconBadgeProps {
  icon: LucideIcon;
  color: string;
  bg: string;
}

function IconBadge({ icon: Icon, color, bg }: IconBadgeProps) {
  return (
    <span className={cn('inline-flex p-2 rounded-lg', bg)}>
      <Icon className={cn('w-4 h-4', color)} />
    </span>
  );
}

export function InfoPopover({ text }: { text: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={e => e.stopPropagation()}
          className="text-muted-foreground/60 hover:text-foreground transition-colors -m-1 p-1 rounded"
          aria-label="Sobre este indicador"
        >
          <Info className="w-3.5 h-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 text-xs text-foreground leading-relaxed" align="start">
        {text}
      </PopoverContent>
    </Popover>
  );
}

interface KpiCardProps extends IconBadgeProps {
  title: string;
  value: string;
  loading?: boolean;
  className?: string;
  description?: string;
}

export function KpiCard({ icon, color, bg, title, value, loading, className, description }: KpiCardProps) {
  return (
    <div className={cn('glass-card p-4 space-y-3', className)}>
      <div className="flex items-start justify-between">
        <IconBadge icon={icon} color={color} bg={bg} />
        {description && <InfoPopover text={description} />}
      </div>
      <div>
        <p className="text-xl font-bold text-foreground leading-none">{loading ? '—' : value}</p>
        <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">{title}</p>
      </div>
    </div>
  );
}

interface SplitKpiCardProps extends IconBadgeProps {
  title: string;
  left: { label: string; value: string };
  right: { label: string; value: string };
  loading?: boolean;
  description?: string;
}

export function SplitKpiCard({ icon, color, bg, title, left, right, loading, description }: SplitKpiCardProps) {
  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <IconBadge icon={icon} color={color} bg={bg} />
        <p className="text-[11px] text-muted-foreground leading-snug">{title}</p>
        {description && <InfoPopover text={description} />}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-lg font-bold text-foreground leading-none">{loading ? '—' : left.value}</p>
          <p className="text-[10px] text-muted-foreground mt-1">{left.label}</p>
        </div>
        <div className="border-l border-border pl-3">
          <p className="text-lg font-bold text-foreground leading-none">{loading ? '—' : right.value}</p>
          <p className="text-[10px] text-muted-foreground mt-1">{right.label}</p>
        </div>
      </div>
    </div>
  );
}

interface ComparativeKpiCardProps extends IconBadgeProps {
  title: string;
  left: { label: string; sum: string; avg: string };
  right: { label: string; sum: string; avg: string };
  loading?: boolean;
  description?: string;
}

export function ComparativeKpiCard({ icon, color, bg, title, left, right, loading, description }: ComparativeKpiCardProps) {
  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <IconBadge icon={icon} color={color} bg={bg} />
        <p className="text-[11px] text-muted-foreground leading-snug">{title}</p>
        {description && <InfoPopover text={description} />}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[left, right].map((block, i) => (
          <div key={i} className={i === 1 ? 'border-l border-border pl-3' : ''}>
            <p className="text-[10px] text-muted-foreground mb-1">{block.label}</p>
            <p className="text-lg font-bold text-foreground leading-none">{loading ? '—' : block.sum}</p>
            <p className="text-[10px] text-muted-foreground mt-1">média {loading ? '—' : block.avg}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

interface ConversionKpiCardProps extends IconBadgeProps {
  title: string;
  percent: number;
  loading?: boolean;
  description?: string;
}

export function ConversionKpiCard({ icon, color, bg, title, percent, loading, description }: ConversionKpiCardProps) {
  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex items-start justify-between">
        <IconBadge icon={icon} color={color} bg={bg} />
        {description && <InfoPopover text={description} />}
      </div>
      <div>
        <p className="text-xl font-bold text-foreground leading-none">{loading ? '—' : formatPct(percent)}</p>
        <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">{title}</p>
      </div>
      <Progress value={loading ? 0 : Math.min(100, Math.max(0, percent))} className="h-1.5" />
    </div>
  );
}
