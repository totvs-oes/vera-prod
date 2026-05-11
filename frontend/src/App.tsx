import { Toaster } from "@/components/ui/toaster";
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
import ForgotPassword from "./pages/ForgotPassword";
import ChangePassword from "./pages/ChangePassword";
import ClientAnalysis from "./pages/ClientAnalysis";
import Cadastros from "./pages/Cadastros";
import BusinessCase from "./pages/BusinessCase";
import Pipeline from "./pages/Pipeline";
import Propostas from "./pages/Propostas";
import ClientsPanel from "./pages/ClientsPanel";
import Reunioes from "./pages/Reunioes";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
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
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/change-password" element={<ChangePassword />} />

            {/* Rotas protegidas */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Index />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin-home"
              element={
                <ProtectedRoute>
                  <AdminHome />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute adminOnly>
                  <AdminPanel />
                </ProtectedRoute>
              }
            />

            <Route
              path="/client-analysis"
              element={
                <ProtectedRoute>
                  <ClientAnalysis />
                </ProtectedRoute>
              }
            />

            <Route
              path="/business-case"
              element={
                <ProtectedRoute>
                  <BusinessCase />
                </ProtectedRoute>
              }
            />

            <Route
              path="/cadastros"
              element={
                <ProtectedRoute adminOnly>
                  <Cadastros />
                </ProtectedRoute>
              }
            />

            <Route
              path="/pipeline"
              element={
                <ProtectedRoute>
                  <Pipeline />
                </ProtectedRoute>
              }
            />

            <Route
              path="/propostas"
              element={
                <ProtectedRoute>
                  <Propostas />
                </ProtectedRoute>
              }
            />

            <Route
              path="/clients"
              element={
                <ProtectedRoute>
                  <ClientsPanel />
                </ProtectedRoute>
              }
            />

            <Route
              path="/reunioes"
              element={
                <ProtectedRoute>
                  <Reunioes />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </PipelineProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
