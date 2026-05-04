import { Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import type { Permission } from '@/types';

interface Props {
  children: React.ReactNode;
  permission: Permission;
}

export function ProtectedRoute({ children, permission }: Props) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!user.permissions.includes(permission)) return <Navigate to="/" replace />;

  return <>{children}</>;
}
