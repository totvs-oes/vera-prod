import {
  Kanban, Flame, TrendingUp, Target, Clock, DollarSign, CheckCircle2,
  Percent, CalendarCheck, Users, Building2, Briefcase, Gauge, Star, Zap,
  LucideIcon,
} from 'lucide-react';
import { IconOption } from '@/types/customIndicator';

// Mapa nome -> componente, na mesma ordem/lista de ICON_OPTIONS.
export const INDICATOR_ICONS: Record<IconOption, LucideIcon> = {
  Kanban, Flame, TrendingUp, Target, Clock, DollarSign, CheckCircle2,
  Percent, CalendarCheck, Users, Building2, Briefcase, Gauge, Star, Zap,
};
