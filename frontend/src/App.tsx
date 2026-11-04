import { ThemeProvider } from "next-themes";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { PipelineProvider } from "@/context/PipelineContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
import AdminPanel from "./pages/AdminPanel";
import AdminHome from "./pages/AdminHome";
import Pending from "./pages/Pending";
import Rejected from "./pages/Rejected";
import ChangePassword from "./pages/ChangePassword";
import ClientAnalysis from "./pages/ClientAnalysis";
import Cadastros from "./pages/Cadastros";
import Configuracoes from "./pages/Configuracoes";
import BusinessCase from "./pages/BusinessCase";
import Pipeline from "./pages/Pipeline";
import Propostas from "./pages/Propostas";
import ClientsPanel from "./pages/ClientsPanel";
import Reunioes from "./pages/Reunioes";
import Indicadores from "./pages/Indicadores";
import Apresentacoes from "./pages/Apresentacoes";
import Ajuda from "./pages/Ajuda";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <PipelineProvider>
          <Routes>
            {/* Rotas públicas */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/pending" element={<Pending />} />
            <Route path="/rejected" element={<Rejected />} />
            <Route path="/change-password" element={<ChangePassword />} />

            {/* Rotas protegidas */}
            <Route path="/" element={
              <ProtectedRoute><AdminHome /></ProtectedRoute>
            } />
            <Route path="/calculadora" element={
              <ProtectedRoute screen="calculadora"><Index /></ProtectedRoute>
            } />
            <Route path="/admin" element={
              <ProtectedRoute adminOnly><AdminPanel /></ProtectedRoute>
            } />
            <Route path="/configuracoes" element={
              <ProtectedRoute adminOnly><Configuracoes /></ProtectedRoute>
            } />
            <Route path="/client-analysis" element={
              <ProtectedRoute screen="painel_executivo"><ClientAnalysis /></ProtectedRoute>
            } />
            <Route path="/business-case" element={
              <ProtectedRoute screen="business_case"><BusinessCase /></ProtectedRoute>
            } />
            <Route path="/cadastros" element={
              <ProtectedRoute adminOnly><Cadastros /></ProtectedRoute>
            } />
            <Route path="/pipeline" element={
              <ProtectedRoute screen="pipeline"><Pipeline /></ProtectedRoute>
            } />
            <Route path="/propostas" element={
              <ProtectedRoute screen="propostas"><Propostas /></ProtectedRoute>
            } />
            <Route path="/clients" element={
              <ProtectedRoute screen="clientes"><ClientsPanel /></ProtectedRoute>
            } />
            <Route path="/reunioes" element={
              <ProtectedRoute screen="reunioes"><Reunioes /></ProtectedRoute>
            } />
            <Route path="/indicadores" element={
              <ProtectedRoute screen="indicadores"><Indicadores /></ProtectedRoute>
            } />
            <Route path="/apresentacoes" element={
              <ProtectedRoute screen="apresentacoes"><Apresentacoes /></ProtectedRoute>
            } />
            <Route path="/ajuda" element={
              <ProtectedRoute><Ajuda /></ProtectedRoute>
            } />

            {/* Fallback */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </PipelineProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  </ThemeProvider>
);

export default App;
