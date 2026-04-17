import { NavLink, useNavigate } from "react-router-dom";
import {
  Bot,
  LayoutDashboard,
  Building2,
  Briefcase,
  ClipboardList,
  Shield,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Kanban,
  FileOutput,
  UsersRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const navItems = [
  { label: "Calculadora de Viabilidade", icon: LayoutDashboard, to: "/", exact: true },
  { label: "Painel Executivo", icon: Building2, to: "/client-analysis" },
];

function NavItem({
  to,
  exact,
  icon: Icon,
  label,
  collapsed,
}: {
  to: string;
  exact?: boolean;
  icon: React.ElementType;
  label: string;
  collapsed: boolean;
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
      <TooltipTrigger asChild>
        <span>{link}</span>
      </TooltipTrigger>
      <TooltipContent side="right" className="text-xs">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

const AppSidebar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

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
        <>
          <NavItem to="/pipeline" icon={Kanban} label="Pipeline" collapsed={collapsed} />
        </>
        {navItems.map((item) => (
          <NavItem key={item.to} {...item} collapsed={collapsed} />
        ))}

        {user?.role === "admin" && (
          <>

            <NavItem
              to="/business-case"
              icon={Briefcase}
              label="Business Case"
              collapsed={collapsed}
            />
            <NavItem to="/propostas" icon={FileOutput} label="Propostas" collapsed={collapsed} />
            <NavItem
              to="/cadastros"
              icon={ClipboardList}
              label="Cadastros"
              collapsed={collapsed}
            />
            <NavItem
              to="/clients"
              icon={UsersRound}
              label="Clientes"
              collapsed={collapsed}
            />
            <NavItem
              to="/admin"
              icon={Shield}
              label="Admin"
              collapsed={collapsed}
            />
          </>
        )}
      </nav>

      {/* Bottom */}
      <div className="border-t border-border px-2 py-3 space-y-1 shrink-0">
        {/* Collapse toggle */}
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="flex flex-row items-center gap-2.5 px-2.5 py-2 rounded-md text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors w-full"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4 shrink-0" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>Recolher</span>
            </>
          )}
        </button>

        {/* User info */}
        {!collapsed && (
          <div className="px-2.5 py-1">
            <p className="text-xs font-medium text-foreground truncate">{user?.name}</p>
            <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
          </div>
        )}

        {/* Logout */}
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
