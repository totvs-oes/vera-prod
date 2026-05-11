import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';

interface ProtectedRouteProps {
  children: React.ReactNode;
  adminOnly?: boolean;
  screen?: string;
}

export const ProtectedRoute = ({ children, adminOnly = false, screen }: ProtectedRouteProps) => {
  const { user, isLoading, can } = useAuth();
  const navigate = useNavigate();

  const isAdmin = user?.role === 'admin';
  const hasPermission = !screen || isAdmin || can(screen);

  useEffect(() => {
    if (!isLoading && user && screen && !isAdmin && !can(screen)) {
      toast.error('Você não possui permissão para acessar esta página.');
      navigate('/admin-home', { replace: true });
    }
  }, [isLoading, user, screen]);

  if (isLoading) {
    return (
      <div className="min-h-screen grid-bg flex items-center justify-center">
        <p className="text-muted-foreground text-sm animate-pulse">Carregando...</p>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (user.status === 'pending') return <Navigate to="/pending" replace />;
  if (user.status === 'rejected') return <Navigate to="/rejected" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/admin-home" replace />;
  if (!hasPermission) return null;

  return <>{children}</>;
};
