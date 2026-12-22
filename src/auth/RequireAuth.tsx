import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { mustSetPassword } from './emailLink';

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <p className="muted">Загрузка…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if ((mustSetPassword() || user.user_metadata?.temp_password) && pathname !== '/set-password') return <Navigate to="/set-password" replace />;
  return <>{children}</>;
}
