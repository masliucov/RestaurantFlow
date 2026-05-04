import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import Login from '@/pages/Login';
import DiningRoom from '@/pages/DiningRoom';
import Kitchen from '@/pages/Kitchen';
import Management from '@/pages/Management';

function DefaultRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.permissions.includes('MANAGEMENT'))  return <Navigate to="/management"  replace />;
  if (user.permissions.includes('KITCHEN'))     return <Navigate to="/kitchen"     replace />;
  if (user.permissions.includes('DINING_ROOM')) return <Navigate to="/dining-room" replace />;
  return <Navigate to="/login" replace />;
}

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main>{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<DefaultRedirect />} />

          <Route path="/dining-room" element={
            <ProtectedRoute permission="DINING_ROOM">
              <Layout><DiningRoom /></Layout>
            </ProtectedRoute>
          } />

          <Route path="/kitchen" element={
            <ProtectedRoute permission="KITCHEN">
              <Layout><Kitchen /></Layout>
            </ProtectedRoute>
          } />

          <Route path="/management" element={
            <ProtectedRoute permission="MANAGEMENT">
              <Layout><Management /></Layout>
            </ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
