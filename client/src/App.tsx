import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { QueueStreamProvider } from './context/QueueStreamContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { SetupBanner } from './components/ui/SetupBanner';
import { GeminiChatbot } from './components/chat/GeminiChatbot';
import { LandingPage } from './pages/LandingPage';
import { UserLoginPage } from './pages/UserLoginPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { LiveDisplayPage } from './pages/LiveDisplayPage';
import { TrackTicketPage } from './pages/TrackTicketPage';

function ProtectedRoute({
  children,
  roles,
  fallbackPath,
}: {
  children: React.ReactNode;
  roles?: Array<'customer' | 'staff' | 'admin'>;
  fallbackPath: string;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm font-semibold text-slate-600">
        Verifying session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to={fallbackPath} replace />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'customer' ? '/dashboard' : '/admin'} replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <QueueStreamProvider>
          <div className="flex min-h-screen flex-col">
            <SetupBanner />
            <Navbar />
            <div className="flex-1">
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<UserLoginPage />} />
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route path="/display" element={<LiveDisplayPage />} />
                <Route path="/track" element={<TrackTicketPage />} />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute fallbackPath="/login">
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute roles={['admin', 'staff']} fallbackPath="/admin/login">
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
            <Footer />
            <GeminiChatbot />
          </div>
        </QueueStreamProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
