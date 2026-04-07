import { motion } from "framer-motion";
import { HoursBreakdown } from "@/lib/calculator";
import {
  Monitor,
  Server,
  Database,
  Link,
  Shield,
  TestTube,
  Cloud,
  Palette,
} from "lucide-react";

interface ResultsPanelProps {
  breakdown: HoursBreakdown;
}

const ITEMS = [
  { key: "frontend" as const, label: "Frontend", icon: Monitor },
  { key: "backend" as const, label: "Backend", icon: Server },
  { key: "database" as const, label: "Banco de Dados", icon: Database },
  { key: "integrations" as const, label: "Integrações", icon: Link },
  { key: "auth" as const, label: "Autenticação", icon: Shield },
  { key: "design" as const, label: "Design/UI", icon: Palette },
  { key: "infrastructure" as const, label: "Infraestrutura", icon: Cloud },
  { key: "testing" as const, label: "Testes/QA", icon: TestTube },
];

const ResultsPanel = ({ breakdown }: ResultsPanelProps) => {
  const maxHours = Math.max(...ITEMS.map((i) => breakdown[i.key]), 1);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="glass-card p-6 space-y-6"
    >
      <div className="text-center space-y-1">
        <p className="text-sm text-muted-foreground font-display uppercase tracking-widest">
          Estimativa Total
        </p>
        <motion.p
          key={breakdown.total}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-5xl font-display font-bold text-primary glow-text"
        >
          {breakdown.total}h
        </motion.p>
        <p className="text-xs text-muted-foreground">
          ≈ {Math.ceil(breakdown.total / 8)} dias úteis · ≈{" "}
          {Math.ceil(breakdown.total / 40)} semanas
        </p>
      </div>

      <div className="h-px bg-border" />

      <div className="space-y-3">
        {ITEMS.map((item, i) => {
          const value = breakdown[item.key];
          if (value === 0) return null;
          const pct = (value / maxHours) * 100;
          return (
            <motion.div
              key={item.key}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className="space-y-1"
            >
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2 text-secondary-foreground">
                  <item.icon className="w-3.5 h-3.5 text-primary/70" />
                  <span>{item.label}</span>
                </div>
                <span className="font-display font-semibold text-foreground">
                  {value}h
                </span>
              </div>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.6, delay: i * 0.05 }}
                  className="h-full bg-primary/80 rounded-full"
                />
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
};

export default ResultsPanel;
