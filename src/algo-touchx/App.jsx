import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './App.css';
import './index.css';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/algo-touchx/components/Navbar';
import Sidebar from '../components/algo-touchx/components/Sidebar';
import Footer from '../components/algo-touchx/components/Footer';
import LandingPage from '../pages/algo-touchx/pages/LandingPage';
import Login from '../pages/algo-touchx/pages/Login';
import Signup from '../pages/algo-touchx/pages/Signup';
import Home from '../pages/algo-touchx/pages/Home';
import StrategiesPage from '../pages/algo-touchx/pages/StrategiesPage';
import PaymentsPage from '../pages/algo-touchx/pages/PaymentsPage';
import UserProfiles from '../pages/algo-touchx/pages/UserProfiles';
import TermsPage from '../pages/algo-touchx/pages/TermsPage';

function App() {
  const { user: authUser, logout: authLogout } = useAuth();
  const [currentPage, setCurrentPage] = useState('landing');
  const [user, setUser] = useState(authUser);

  const location = useLocation();
  const navigate = useNavigate();

  // Sync state with URL path changes
  useEffect(() => {
    const path = location.pathname.replace(/^\/algo-touchx\/?/, '');

    if (path === 'login') {
      setCurrentPage('login');
    } else if (path === 'signup') {
      setCurrentPage('signup');
    } else if (path === 'dashboard' || path === 'home') {
      setCurrentPage('home');
    } else if (path === 'strategies') {
      setCurrentPage('strategies');
    } else if (path === 'broker' || path === 'payments') {
      setCurrentPage('payments');
    } else if (path === 'settings' || path === 'profile') {
      setCurrentPage('profile');
    } else if (path === 'terms') {
      setCurrentPage('terms');
    } else if (path === '' || path === 'landing') {
      setCurrentPage('landing');
    }
  }, [location.pathname]);

  useEffect(() => {
    setUser(authUser);
    if (!authUser) {
      const path = location.pathname.replace(/^\/algo-touchx\/?/, '');
      if (path !== '' && path !== 'landing' && path !== 'login' && path !== 'signup' && path !== 'terms') {
        navigate('/algo-touchx/');
      }
    }
  }, [authUser, navigate, location.pathname]);

  // Update document title dynamically based on active page
  useEffect(() => {
    switch (currentPage) {
      case 'landing':
        document.title = 'AlgoTouchX | Secure Algorithmic Trading Platform';
        break;
      case 'login':
        document.title = 'Login - AlgoTouchX';
        break;
      case 'signup':
        document.title = 'Sign Up - AlgoTouchX';
        break;
      case 'home':
        document.title = 'Dashboard - AlgoTouchX';
        break;
      case 'strategies':
        document.title = 'Strategies Workspace - AlgoTouchX';
        break;
      case 'payments':
        document.title = 'Wallet & Brokerage - AlgoTouchX';
        break;
      case 'profile':
        document.title = 'API Settings & Profile - AlgoTouchX';
        break;
      case 'terms':
        document.title = 'Terms & Conditions - AlgoTouchX';
        break;
      default:
        document.title = 'AlgoTouchX';
    }
  }, [currentPage]);

  const handleSetPage = (page) => {
    let path = '';
    if (page === 'login') path = '/algo-touchx/login';
    else if (page === 'signup') path = '/algo-touchx/signup';
    else if (page === 'home') path = '/algo-touchx/dashboard';
    else if (page === 'strategies') path = '/algo-touchx/strategies';
    else if (page === 'payments') path = '/algo-touchx/broker';
    else if (page === 'profile') path = '/algo-touchx/settings';
    else if (page === 'terms') path = '/algo-touchx/terms';
    else if (page === 'landing') path = '/algo-touchx/';

    navigate(path);
  };

  const handleSetUser = (val) => {
    if (val === null) {
      authLogout();
    }
    setUser(val);
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'landing':
        return <LandingPage setCurrentPage={handleSetPage} user={user} />;
      case 'login':
        return <Login setCurrentPage={handleSetPage} setUser={handleSetUser} />;
      case 'signup':
        return <Signup setCurrentPage={handleSetPage} setUser={handleSetUser} />;
      case 'home':
        return <Home user={user} setCurrentPage={handleSetPage} />;
      case 'strategies':
        return <StrategiesPage />;
      case 'payments':
        return <PaymentsPage />;
      case 'profile':
        return <UserProfiles user={user} setUser={handleSetUser} />;
      case 'terms':
        return <TermsPage setCurrentPage={handleSetPage} />;
      default:
        return <LandingPage setCurrentPage={handleSetPage} user={user} />;
    }
  };

  const isDashboard = ['home', 'strategies', 'payments', 'profile'].includes(currentPage);
  const isAuthPage = ['login', 'signup'].includes(currentPage);

  if (isAuthPage) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#030712' }} className="algo-touchx-root">
        {renderPage()}
      </div>
    );
  }

  if (isDashboard) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', position: 'relative', backgroundColor: 'var(--bg-main)' }} className="dashboard-layout algo-touchx-root">
        <Sidebar
          currentPage={currentPage}
          setCurrentPage={handleSetPage}
          user={user}
          setUser={handleSetUser}
        />

        <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', height: '100vh', overflowY: 'auto' }} className="dashboard-content-wrapper">
          <main style={{ flexGrow: 1, paddingBottom: '40px' }}>
            {renderPage()}
          </main>
        </div>

        <style>{`
          @media (max-width: 768px) {
            .dashboard-layout {
              flex-direction: column !important;
            }
            .dashboard-content-wrapper {
              margin-top: 20px;
            }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', position: 'relative', backgroundColor: 'var(--bg-main)' }} className="algo-touchx-root">
      <Navbar
        currentPage={currentPage}
        setCurrentPage={handleSetPage}
        user={user}
        setUser={handleSetUser}
      />

      <main style={{ flexGrow: 1, paddingBottom: '40px' }}>
        {renderPage()}
      </main>

      <Footer setCurrentPage={handleSetPage} />
    </div>
  );
}

export default App;
