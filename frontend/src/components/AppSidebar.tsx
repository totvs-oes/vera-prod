import { NavLink, useNavigate } from "react-router-dom";
import {
  Bot, Home, LayoutDashboard, Building2, Briefcase, ClipboardList,
  Shield, LogOut, ChevronLeft, ChevronRight, Kanban, FileOutput,
  UsersRound, CalendarDays,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useState } from "react";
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
            ? "bg-primary/10 text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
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

const AppSidebar = () => {
  const { user, can, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => { logout(); navigate("/login"); };

  const isAdmin = user?.role === 'admin';

  return (
    <aside
      className={cn(
        "flex flex-col h-screen sticky top-0 bg-card border-r border-border transition-all duration-200 shrink-0",
        collapsed ? "w-14" : "w-52"
      )}
    >
      {/* Logo */}
      <div className="flex flex-row items-center gap-2.5 px-3 h-14 border-b border-border shrink-0">
        <Bot className="w-5 h-5 text-primary shrink-0" />
        {!collapsed && (
          <span className="font-semibold text-sm text-foreground truncate">Calculadora de Viabilidade</span>
        )}
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
        {(isAdmin || can('home'))             && <NavItem to="/admin-home"      icon={Home}          label="Home"                        collapsed={collapsed} />}
        {(isAdmin || can('pipeline'))         && <NavItem to="/pipeline"        icon={Kanban}        label="Pipeline"                    collapsed={collapsed} />}
        {(isAdmin || can('reunioes'))         && <NavItem to="/reunioes"        icon={CalendarDays}  label="Reuniões"                    collapsed={collapsed} />}
        {(isAdmin || can('calculadora'))      && <NavItem to="/"                icon={LayoutDashboard} label="Calculadora de Viabilidade" exact collapsed={collapsed} />}
        {(isAdmin || can('painel_executivo')) && <NavItem to="/client-analysis" icon={Building2}     label="Painel Executivo"            collapsed={collapsed} />}
        {(isAdmin || can('business_case'))    && <NavItem to="/business-case"   icon={Briefcase}     label="Business Case"               collapsed={collapsed} />}
        {(isAdmin || can('propostas'))        && <NavItem to="/propostas"       icon={FileOutput}    label="Propostas"                   collapsed={collapsed} />}
        {(isAdmin || can('clientes'))         && <NavItem to="/clients"         icon={UsersRound}    label="Clientes"                    collapsed={collapsed} />}
        {isAdmin && <NavItem to="/cadastros"  icon={ClipboardList} label="Cadastros" collapsed={collapsed} />}
        {isAdmin && <NavItem to="/admin"      icon={Shield}        label="Admin"     collapsed={collapsed} />}
      </nav>

      {/* Bottom */}
      <div className="border-t border-border px-2 py-3 space-y-1 shrink-0">
        <button
          onClick={() => setCollapsed(c => !c)}
          className="flex flex-row items-center gap-2.5 px-2.5 py-2 rounded-md text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors w-full"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4 shrink-0" />
          ) : (
            <><ChevronLeft className="w-4 h-4 shrink-0" /><span>Recolher</span></>
          )}
        </button>

        {!collapsed && (
          <div className="px-2.5 py-1">
            <p className="text-xs font-medium text-foreground truncate">{user?.name}</p>
            <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
          </div>
        )}

        <button
          onClick={handleLogout}
          className="flex flex-row items-center gap-2.5 px-2.5 py-2 rounded-md text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors w-full"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sair</span>}
        </button>
      </div>
    </aside>
  );
};

export default AppSidebar;
