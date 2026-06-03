import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// Components
import Navbar from './components/common/Navbar';

// Pages
import IndexPage from './pages/IndexPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import SubscriptionPage from './pages/SubscriptionPage';
import AddBrokerPage from './pages/AddBrokerPage';
import FavoritesPage from './pages/FavoritesPage';
import TradingTerminalPage from './pages/TradingTerminalPage';
import ReflexPage from './pages/ReflexPage';
import SupportPage from './pages/SupportPage';
import SettingsPage from './pages/SettingsPage';
import DhanCallbackPage from './pages/DhanCallbackPage';
import ChartPage from './pages/ChartPage';

// Protected Route Guard
const ProtectedRoute = ({ children }) => {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
};

// Main Layout component that intelligently displays navbar/full-width container
function LayoutWrapper({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  // Define public paths that shouldn't show the dashboard shell
  const publicPaths = ['/', '/login', '/signup'];
  const isPublic = publicPaths.includes(location.pathname);

  // Define routes that shouldn't have container padding (like terminal page for full width look!)
  const isTerminal = location.pathname === '/terminal' || location.pathname === '/chart';

  React.useEffect(() => {
    const savedTheme = localStorage.getItem('touchx_global_theme') || 'dark';
    if (savedTheme === 'dark') {
      document.body.classList.add('theme-dark');
      document.body.classList.remove('theme-light');
    } else {
      document.body.classList.add('theme-light');
      document.body.classList.remove('theme-dark');
    }
  }, [location.pathname]);

  if (isPublic || !user) {
    return <>{children}</>;
  }

  return (
    <div className="min-vh-screen" style={{ backgroundColor: 'var(--bg-light)' }}>
      {!isTerminal && <Navbar />}
      <main className={isTerminal ? "w-100 py-0 px-0 m-0" : "container-fluid py-2 px-5"}>
        {children}
      </main>
    </div>
  );
}

function AppRoutes() {
  return (
    <LayoutWrapper>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<IndexPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />

        {/* Private Routes */}
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        } />
        <Route path="/terminal" element={
          <ProtectedRoute>
            <TradingTerminalPage />
          </ProtectedRoute>
        } />
        <Route path="/reflex" element={
          <ProtectedRoute>
            <ReflexPage />
          </ProtectedRoute>
        } />
        <Route path="/brokers" element={
          <ProtectedRoute>
            <AddBrokerPage />
          </ProtectedRoute>
        } />
        <Route path="/favorites" element={
          <ProtectedRoute>
            <FavoritesPage />
          </ProtectedRoute>
        } />
        <Route path="/subscription" element={
          <ProtectedRoute>
            <SubscriptionPage />
          </ProtectedRoute>
        } />
        <Route path="/support" element={
          <ProtectedRoute>
            <SupportPage />
          </ProtectedRoute>
        } />
        <Route path="/settings" element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        } />

        {/* Dhan OAuth Callback */}
        <Route path="/dhan/callback" element={
          <ProtectedRoute>
            <DhanCallbackPage />
          </ProtectedRoute>
        } />

        {/* Dedicated Fullscreen Chart */}
        <Route path="/chart" element={
          <ProtectedRoute>
            <ChartPage />
          </ProtectedRoute>
        } />

        {/* Catch-All Redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </LayoutWrapper>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}
