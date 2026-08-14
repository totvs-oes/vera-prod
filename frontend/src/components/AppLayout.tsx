import { useState, type ReactNode } from "react";
import AppSidebar from "./AppSidebar";
import { AIChatModal } from "./AIChatModal";
import { NotificationBell } from "./NotificationBell";
import { ThemeToggle } from "./ThemeToggle";
import { Bot } from "lucide-react";

interface AppLayoutProps {
  children: ReactNode;
}

const AppLayout = ({ children }: AppLayoutProps) => {
  const [chatOpen, setChatOpen] = useState(false);

  return (
    <div className="flex flex-row min-h-screen grid-bg">
      <AppSidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-11 shrink-0 border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-30 flex items-center justify-end px-4 gap-1">
          <ThemeToggle />
          <NotificationBell />
        </header>

        {/* Conteúdo */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>

      {/* Botão flutuante IA */}
      <button
        onClick={() => setChatOpen(true)}
        className="fixed bottom-5 right-5 z-50 w-12 h-12 rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 transition-all hover:scale-105 flex items-center justify-center"
        title="Assistente IA"
      >
        <Bot className="w-5 h-5" />
      </button>

      <AIChatModal open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
};

export default AppLayout;
