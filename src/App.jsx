import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// Components
import Navbar from './components/common/Navbar';

// Pages
import IndexPage from './pages/IndexPage';
import AboutPage from './pages/AboutPage';
import TouchWithUsPage from './pages/TouchWithUsPage';
import ProductsPage from './pages/ProductsPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import SubscriptionPage from './pages/SubscriptionPage';
import AddBrokerPage from './pages/AddBrokerPage';
import FavoritesPage from './pages/FavoritesPage';
import TradingTerminalPage from './pages/TradingTerminalPage';
import OptionChainPage from './pages/OptionChainPage';
import OptionAnalyticsPage from './pages/option-analytics/OptionAnalyticsPage';
import OptionAnalyticsDashboardPage from './pages/option-analytics/OptionAnalyticsDashboardPage';
import PreOpenMarketPage from './pages/option-analytics/PreOpenMarketPage';
import ReflexPage from './pages/ReflexPage';
import SupportPage from './pages/SupportPage';
import SettingsPage from './pages/SettingsPage';
import DhanCallbackPage from './pages/DhanCallbackPage';
import ZerodhaCallbackPage from './pages/ZerodhaCallbackPage';
import AngelOneCallbackPage from './pages/AngelOneCallbackPage';
import UpstoxCallbackPage from './pages/UpstoxCallbackPage';
import AliceBlueCallbackPage from './pages/AliceBlueCallbackPage';
import FyersCallbackPage from './pages/FyersCallbackPage';
import GrowwCallbackPage from './pages/GrowwCallbackPage';
import ZebuCallbackPage from './pages/ZebuCallbackPage';
import FivePaisaCallbackPage from './pages/FivePaisaCallbackPage';
import KotakNeoCallbackPage from './pages/KotakNeoCallbackPage';
import AlgoTouchXApp from './algo-touchx/App';
import InvoicePage from './pages/InvoicePage';
import AutoTradeHistoryPage from './pages/AutoTradeHistoryPage';
import UnderDevelopmentPage from './pages/UnderDevelopmentPage';

// Protects routes from non-dev-authorized users
const DevAuthorizedRoute = ({ children }) => {
  const location = useLocation();
  const isDevAuthorized =
    sessionStorage.getItem('touchx_dev_authorized') === 'true' ||
    localStorage.getItem('touchx_dev_authorized') === 'true';

  if (!isDevAuthorized) {
    return <Navigate to="/under-development" state={{ from: location }} replace />;
  }

  return children;
};

// Protected Route Guard
const ProtectedRoute = ({ children }) => {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <DevAuthorizedRoute>
      {children}
    </DevAuthorizedRoute>
  );
};

// Route for authenticated but not yet dev-authorized users
const DevGateRoute = ({ children }) => {
  const { user } = useAuth();
  const isDevAuthorized = sessionStorage.getItem('touchx_dev_authorized') === 'true';

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (isDevAuthorized) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Main Layout component that intelligently displays navbar/full-width container
function LayoutWrapper({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  // Define public paths that shouldn't show the dashboard shell
  const publicPaths = ['/', '/about', '/contact', '/touch-with-us', '/products', '/login', '/signup', '/under-development'];
  const isPublic = publicPaths.includes(location.pathname);

  // Define routes that shouldn't have container padding (like terminal page for full width look!)
  const isTerminal = location.pathname === '/terminal' || location.pathname === '/option-chain' || location.pathname === '/option-analytics' || location.pathname === '/option-analytics-dashboard' || location.pathname === '/pre-open-market' || location.pathname.startsWith('/algo-touchx');

  React.useEffect(() => {
    const lightOnlyPaths = ['/dashboard', '/reflex', '/subscription', '/support', '/settings', '/invoices', '/option-chain', '/option-analytics', '/option-analytics-dashboard', '/pre-open-market'];
    if (lightOnlyPaths.includes(location.pathname)) {
      document.body.classList.add('theme-light');
      document.body.classList.remove('theme-dark');
      return;
    }
    const isManuallySet = localStorage.getItem('touchx_theme_manually_set') === 'true';
    const savedTheme = isManuallySet ? (localStorage.getItem('touchx_global_theme') || 'light') : 'light';
    if (savedTheme === 'dark') {
      document.body.classList.add('theme-dark');
      document.body.classList.remove('theme-light');
    } else {
      document.body.classList.add('theme-light');
      document.body.classList.remove('theme-dark');
    }
  }, [location.pathname]);

  // Update document title dynamically based on active page in the main shell
  React.useEffect(() => {
    if (location.pathname.startsWith('/algo-touchx')) {
      // Allow AlgoTouchXApp to manage its own titles
      return;
    }

    switch (location.pathname) {
      case '/':
        document.title = 'TouchXTrade | Secure Trading Platform';
        break;
      case '/about':
        document.title = 'About Us - TouchXTrade';
        break;
      case '/contact':
      case '/touch-with-us':
        document.title = 'Contact Us - TouchXTrade';
        break;
      case '/products':
        document.title = 'Our Products - TouchXTrade';
        break;
      case '/login':
        document.title = 'Login - TouchXTrade';
        break;
      case '/signup':
        document.title = 'Sign Up - TouchXTrade';
        break;
      case '/dashboard':
        document.title = 'Dashboard - TouchXTrade';
        break;
      case '/terminal':
        document.title = 'Trading Terminal - TouchXTrade';
        break;
      case '/option-chain':
        document.title = 'Option Chain - TouchXTrade';
        break;
      case '/option-analytics':
        document.title = 'Option Analytics - TouchXTrade';
        break;
      case '/option-analytics-dashboard':
        document.title = 'Option Analytics Dashboard - TouchXTrade';
        break;
      case '/pre-open-market':
        document.title = 'Pre-Open Market - TouchXTrade';
        break;
      case '/reflex':
        document.title = 'Reflex Engine - TouchXTrade';
        break;
      case '/brokers':
        document.title = 'Broker Connect - TouchXTrade';
        break;
      case '/favorites':
        document.title = 'Favorites - TouchXTrade';
        break;
      case '/subscription':
        document.title = 'Pricing & Subscriptions - TouchXTrade';
        break;
      case '/support':
        document.title = 'Support Desk - TouchXTrade';
        break;
      case '/settings':
        document.title = 'Settings & Profile - TouchXTrade';
        break;
      case '/invoices':
        document.title = 'Invoices - TouchXTrade';
        break;
      case '/auto-trade-history':
        document.title = 'Auto Trade History - TouchXTrade';
        break;
      case '/under-development':
        document.title = 'Under Development - TouchXTrade';
        break;
      default:
        if (location.pathname.includes('/callback')) {
          document.title = 'Broker Connection Callback - TouchXTrade';
        } else {
          document.title = 'TouchXTrade';
        }
    }
  }, [location.pathname]);

  if (isPublic || !user) {
    return <>{children}</>;
  }

  return (
    <div className="min-vh-screen" style={{ backgroundColor: 'var(--bg-light)' }}>
      {!isTerminal && <Navbar />}
      <main className={isTerminal ? "w-100 py-0 px-0 m-0" : "container-fluid py-2 px-3 px-md-5"}>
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
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<TouchWithUsPage />} />
        <Route path="/touch-with-us" element={<Navigate to="/contact" replace />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/under-development" element={
          <DevGateRoute>
            <UnderDevelopmentPage />
          </DevGateRoute>
        } />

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
        <Route path="/option-chain" element={
          <ProtectedRoute>
            <OptionChainPage />
          </ProtectedRoute>
        } />
        <Route path="/option-analytics" element={
          <ProtectedRoute>
            <OptionAnalyticsPage />
          </ProtectedRoute>
        } />
        <Route path="/option-analytics-dashboard" element={
          <ProtectedRoute>
            <OptionAnalyticsDashboardPage />
          </ProtectedRoute>
        } />
        <Route path="/pre-open-market" element={
          <ProtectedRoute>
            <PreOpenMarketPage />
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
        <Route path="/invoices" element={
          <ProtectedRoute>
            <InvoicePage />
          </ProtectedRoute>
        } />
        <Route path="/auto-trade-history" element={
          <ProtectedRoute>
            <AutoTradeHistoryPage />
          </ProtectedRoute>
        } />


        {/* Dhan OAuth Callback */}
        <Route path="/dhan/callback" element={
          <ProtectedRoute>
            <DhanCallbackPage />
          </ProtectedRoute>
        } />

        {/* Zerodha OAuth Callback */}
        <Route path="/zerodha/callback" element={
          <ProtectedRoute>
            <ZerodhaCallbackPage />
          </ProtectedRoute>
        } />

        {/* Upstox OAuth Callback */}
        <Route path="/upstox/callback" element={
          <ProtectedRoute>
            <UpstoxCallbackPage />
          </ProtectedRoute>
        } />

        {/* Angel One OAuth Callback */}
        <Route path="/angelone/callback" element={
          <ProtectedRoute>
            <AngelOneCallbackPage />
          </ProtectedRoute>
        } />

        {/* Alice Blue OAuth Callback */}
        <Route path="/aliceblue/callback" element={
          <ProtectedRoute>
            <AliceBlueCallbackPage />
          </ProtectedRoute>
        } />

        {/* Fyers OAuth Callback */}
        <Route path="/fyers/callback" element={
          <ProtectedRoute>
            <FyersCallbackPage />
          </ProtectedRoute>
        } />

        {/* Groww OAuth Callback */}
        <Route path="/groww/callback" element={
          <ProtectedRoute>
            <GrowwCallbackPage />
          </ProtectedRoute>
        } />

        {/* Zebu OAuth Callback */}
        <Route path="/zebu/callback" element={
          <ProtectedRoute>
            <ZebuCallbackPage />
          </ProtectedRoute>
        } />

        {/* 5Paisa OAuth Callback */}
        <Route path="/fivepaisa/callback" element={
          <ProtectedRoute>
            <FivePaisaCallbackPage />
          </ProtectedRoute>
        } />

        {/* Kotak Neo OAuth Callback */}
        <Route path="/kotakneo/callback" element={
          <ProtectedRoute>
            <KotakNeoCallbackPage />
          </ProtectedRoute>
        } />

        {/* Algo TouchX */}
        <Route path="/algo-touchx/*" element={
          <ProtectedRoute>
            <AlgoTouchXApp />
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
