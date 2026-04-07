import { ReactNode } from "react";

interface ParameterCardProps {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}

const ParameterCard = ({ icon, title, children }: ParameterCardProps) => (
  <div className="glass-card p-5 space-y-3">
    <div className="flex items-center gap-2">
      <span className="text-primary">{icon}</span>
      <h3 className="font-display text-sm font-semibold tracking-wide uppercase text-foreground/80">
        {title}
      </h3>
    </div>
    {children}
  </div>
);

export default ParameterCard;
