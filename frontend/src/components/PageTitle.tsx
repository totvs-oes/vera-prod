import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageTitleProps {
  title: ReactNode;
  icon?: LucideIcon;
  description?: ReactNode;
  className?: string;
}

export function PageTitle({ title, icon: Icon, description, className }: PageTitleProps) {
  return (
    <div className={cn("space-y-1", className)}>
      {Icon ? (
        <div className="flex items-center gap-2">
          <Icon className="w-5 h-5 text-primary shrink-0" />
          <h1 className="text-xl font-display font-bold tracking-tight glow-text">{title}</h1>
        </div>
      ) : (
        <h1 className="text-xl font-display font-bold tracking-tight glow-text">{title}</h1>
      )}
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}
