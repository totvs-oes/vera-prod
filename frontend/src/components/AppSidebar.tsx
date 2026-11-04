import { NavLink, useNavigate } from "react-router-dom";
import {
  Bot, Home, LayoutDashboard, Building2, Briefcase,
  LogOut, ChevronLeft, ChevronRight, Kanban, FileOutput,
  UsersRound, CalendarDays, Settings, HelpCircle, Gauge, MonitorPlay,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useState, type ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

function NavItem({
  to, exact, icon: Icon, label, collapsed,
}: {
  to: string; exact?: boolean; icon: React.ElementType; label: string; collapsed: boolean;
}) {
  const link = (
    <NavLink
      to={to}
      end={exact}
      className={({ isActive }) =>
        cn(
          "flex flex-row items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium transition-colors w-full",
          isActive
            ? "bg-sidebar-accent text-sidebar-primary font-semibold"
            : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
        )
      }
    >
      <Icon className="w-4 h-4 shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </NavLink>
  );

  if (!collapsed) return link;

  return (
    <Tooltip delayDuration={0}>
      <TooltipTrigger asChild><span>{link}</span></TooltipTrigger>
      <TooltipContent side="right" className="text-xs">{label}</TooltipContent>
    </Tooltip>
  );
}

function NavSection({ label, collapsed, children }: { label: string; collapsed: boolean; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      {!collapsed && (
        <p className="px-2.5 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
          {label}
        </p>
      )}
      {children}
    </div>
  );
}

const AppSidebar = () => {
  const { user, can, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => { logout(); navigate("/login"); };

  const isAdmin = user?.role === 'admin';

  const showHome = isAdmin || can('home');
  const showComercial =
    isAdmin || can('pipeline') || can('reunioes') || can('calculadora') ||
    can('painel_executivo') || can('business_case') || can('propostas') || can('indicadores') || can('apresentacoes');

  return (
    <aside
      className={cn(
        "flex flex-col h-screen sticky top-0 bg-sidebar border-r border-sidebar-border transition-all duration-200 shrink-0",
        collapsed ? "w-14" : "w-52"
      )}
    >
      {/* Logo */}
      <div className="flex flex-row items-center gap-2.5 px-3 h-14 border-b border-sidebar-border shrink-0">
        <Bot className="w-5 h-5 text-sidebar-primary shrink-0" />
        {!collapsed && (
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-xs text-sidebar-foreground tracking-wide uppercase leading-tight">V.E.R.A</span>
            <span className="font-medium text-[10px] text-sidebar-foreground/50 truncate leading-tight">Value Engineering & Return Analysis</span>
          </div>
        )}
      </div>

      {/* Nav items — agrupados por seção */}
      <nav className="flex-1 px-2 pb-3 space-y-1 overflow-y-auto">
        {showHome && (
          <NavSection label="Principal" collapsed={collapsed}>
            <NavItem to="/" icon={Home} label="Home" exact collapsed={collapsed} />
          </NavSection>
        )}

        {showComercial && (
          <NavSection label="Comercial" collapsed={collapsed}>
            {(isAdmin || can('pipeline'))         && <NavItem to="/pipeline"        icon={Kanban}        label="Pipeline"                    collapsed={collapsed} />}
            {(isAdmin || can('reunioes'))         && <NavItem to="/reunioes"        icon={CalendarDays}  label="Reuniões"                    collapsed={collapsed} />}
            {(isAdmin || can('calculadora'))      && <NavItem to="/calculadora"     icon={LayoutDashboard} label="Calculadora de Viabilidade" collapsed={collapsed} />}
            {(isAdmin || can('painel_executivo')) && <NavItem to="/client-analysis" icon={Building2}     label="Painel Executivo"            collapsed={collapsed} />}
            {(isAdmin || can('business_case'))    && <NavItem to="/business-case"   icon={Briefcase}     label="Business Case"               collapsed={collapsed} />}
            {(isAdmin || can('propostas'))        && <NavItem to="/propostas"       icon={FileOutput}    label="Propostas"                   collapsed={collapsed} />}
            {(isAdmin || can('indicadores'))      && <NavItem to="/indicadores"     icon={Gauge}         label="Meus Indicadores"            collapsed={collapsed} />}
            {(isAdmin || can('apresentacoes'))    && <NavItem to="/apresentacoes"   icon={MonitorPlay}   label="Apresentações"               collapsed={collapsed} />}
          </NavSection>
        )}

        <NavSection label="Conta" collapsed={collapsed}>
          {isAdmin && <NavItem to="/configuracoes" icon={Settings} label="Configurações" collapsed={collapsed} />}
          <NavItem to="/ajuda" icon={HelpCircle} label="Ajuda" collapsed={collapsed} />
        </NavSection>
      </nav>

      {/* Bottom */}
      <div className="border-t border-sidebar-border px-2 py-3 space-y-1 shrink-0">
        <button
          onClick={() => setCollapsed(c => !c)}
          className="flex flex-row items-center gap-2.5 px-2.5 py-2 rounded-md text-xs text-sidebar-foreground/50 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground transition-colors w-full"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4 shrink-0" />
          ) : (
            <><ChevronLeft className="w-4 h-4 shrink-0" /><span>Recolher</span></>
          )}
        </button>

        {!collapsed && (
          <div className="px-2.5 py-1">
            <p className="text-xs font-medium text-sidebar-foreground truncate">{user?.name}</p>
            <p className="text-[10px] text-sidebar-foreground/50 truncate">{user?.email}</p>
          </div>
        )}

        <button
          onClick={handleLogout}
          className="flex flex-row items-center gap-2.5 px-2.5 py-2 rounded-md text-xs text-sidebar-foreground/50 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground transition-colors w-full"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sair</span>}
        </button>
      </div>
    </aside>
  );
};

export default AppSidebar;
