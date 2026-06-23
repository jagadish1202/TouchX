import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  const [subscription, setSubscription] = useState(() => {
    const saved = localStorage.getItem('subscription');
    return saved ? JSON.parse(saved) : { active: false, plan: 'Free', endsAt: null };
  });

  const [brokers, setBrokers] = useState([]);
  const [loadingBrokers, setLoadingBrokers] = useState(true);

  // Fetch brokers from backend
  const fetchBrokers = useCallback(async () => {
    setLoadingBrokers(true);
    try {
      const res = await api.get('/api/v1/brokers');
      if (res.success && res.brokers) {
        const mapped = res.brokers.map(b => ({
          id: b.id,
          brokerName: b.broker_name,
          clientId: b.client_id,
          apiKey: b.api_key,
          apiSecret: b.api_secret,
          accessToken: b.access_token,
          dataAccessToken: b.data_access_token,
          dataApiKey: b.data_api_key,
          redirectUrl: b.redirect_url,
          dhanPin: b.dhan_pin,
          accountTag: b.account_tag,
          status: b.status,
          tokenGeneratedAt: b.token_generated_at,
          tokenExpiresAt: b.token_expires_at,
          createdAt: b.created_at,
          updatedAt: b.updated_at
        }));
        setBrokers(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch brokers:", err);
    } finally {
      setLoadingBrokers(false);
    }
  }, []);

  // Verify session validity on startup/reload
  useEffect(() => {
    const verifySession = async () => {
      const token = localStorage.getItem('touchx_access_token');
      if (token) {
        try {
          const res = await api.get('/api/v1/auth/me');
          if (res.success && res.user) {
            setUser({
              id: res.user.id,
              email: res.user.email,
              fullName: res.user.full_name,
              phone: res.user.mobile_number,
              role: res.user.role
            });
            // Fetch brokers after session verified
            await fetchBrokers();
          }
        } catch (err) {
          console.error("Session verification failed on mount:", err);
          // Only log out if the backend explicitly reports 401 Unauthorized
          if (err.status === 401) {
            logout();
          }
        } finally {
          setLoadingBrokers(false);
        }
      } else {
        setLoadingBrokers(false);
      }
    };
    verifySession();
  }, [fetchBrokers]);

  // Set up automatic token refresh
  useEffect(() => {
    const checkTokenExpiration = async () => {
      const token = localStorage.getItem('touchx_access_token');
      const refreshToken = localStorage.getItem('touchx_refresh_token');

      // If we have both tokens, check if access token is expired or expiring soon
      if (token && refreshToken) {
        try {
          // This will automatically refresh if needed
          await api.refreshAccessToken();
        } catch (err) {
          console.warn('Token refresh check failed:', err);
          // If refresh fails, we'll let individual API calls handle it
        }
      }
    };

    // Check token expiration every 5 minutes
    const interval = setInterval(checkTokenExpiration, 5 * 60 * 1000);

    // Initial check
    checkTokenExpiration();

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (user) {
      localStorage.setItem('user', JSON.stringify(user));
    } else {
      localStorage.removeItem('user');
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem('subscription', JSON.stringify(subscription));
  }, [subscription]);

  const login = async (email, password) => {
    const res = await api.post('/api/v1/auth/login', { email, password });
    if (res.success) {
      // Clear any previous dev authorization
      localStorage.removeItem('touchx_dev_authorized');
      sessionStorage.removeItem('touchx_dev_authorized');

      // Use the api's internal token setting which handles expiration tracking
      // The login endpoint already returns the tokens, so we need to set them properly
      localStorage.setItem('touchx_access_token', res.access_token);
      localStorage.setItem('touchx_refresh_token', res.refresh_token);

      // Also set expiration for access token if we can decode it
      try {
        const payload = JSON.parse(
          decodeURIComponent(
            window.atob(
              res.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
            )
          ).split('').map(function (c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
          }).join('')
        );
        if (payload && payload.exp) {
          const expiresAt = payload.exp * 1000;
          localStorage.setItem('touchx_access_token_expiresAt', expiresAt.toString());
        }
      } catch (e) {
        console.warn('Could not decode access token for expiration tracking:', e);
      }

      const userData = {
        id: res.user.id,
        email: res.user.email,
        fullName: res.user.full_name,
        phone: res.user.mobile_number,
        role: res.user.role
      };
      setUser(userData);

      // Auto-set basic subscription for demo if needed
      setSubscription({
        active: true,
        plan: 'TouchX Pro',
        endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      });

      // Fetch brokers from DB after login
      setTimeout(() => fetchBrokers(), 100);
      return true;
    }
    return false;
  };

  const signup = async (fullName, email, mobileNumber, password) => {
    const res = await api.post('/api/v1/auth/signup', {
      full_name: fullName,
      email: email,
      mobile_number: mobileNumber,
      password: password
    });

    return !!res.success;
  };

  const logout = () => {
    setUser(null);
    setSubscription({ active: false, plan: 'Free', endsAt: null });
    setBrokers([]);
    localStorage.removeItem('user');
    localStorage.removeItem('subscription');
    localStorage.removeItem('touchx_access_token');
    localStorage.removeItem('touchx_refresh_token');
    localStorage.removeItem('touchx_access_token_expiresAt');
    localStorage.removeItem('touchx_dev_authorized');
    sessionStorage.removeItem('touchx_dev_authorized');
  };

  const updateUser = (updatedDetails) => {
    setUser(prev => {
      if (!prev) return null;
      const newUser = { ...prev, ...updatedDetails };
      localStorage.setItem('user', JSON.stringify(newUser));
      return newUser;
    });
    return true;
  };

  const changePassword = (currentPass, newPass) => {
    // Simulated validation and password change
    return true;
  };

  const deleteAccount = () => {
    setUser(null);
    setSubscription({ active: false, plan: 'Free', endsAt: null });
    setBrokers([]);
    localStorage.clear();
    sessionStorage.clear();
  };

  const updateSubscription = (plan, durationDays) => {
    const endsAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
    setSubscription({ active: true, plan, endsAt });
  };

  const addBroker = async (broker) => {
    const res = await api.post('/api/v1/brokers', {
      broker_name: broker.brokerName,
      client_id: broker.clientId || broker.brokerClientId,
      api_key: broker.apiKey,
      api_secret: broker.apiSecret || broker.apiSecretKey,
      access_token: broker.accessToken || null,
      data_access_token: broker.dataAccessToken || null,
      data_api_key: broker.dataApiKey || null,
      redirect_url: broker.redirectUrl || null,
      dhan_pin: broker.dhanPin || null,
      account_tag: broker.accountTag || null
    });

    if (res.success && res.broker) {
      const newBroker = {
        id: res.broker.id,
        brokerName: res.broker.broker_name,
        clientId: res.broker.client_id,
        apiKey: res.broker.api_key,
        apiSecret: res.broker.api_secret,
        accessToken: res.broker.access_token,
        dataAccessToken: res.broker.data_access_token,
        dataApiKey: res.broker.data_api_key,
        redirectUrl: res.broker.redirect_url,
        dhanPin: res.broker.dhan_pin,
        accountTag: res.broker.account_tag,
        status: res.broker.status,
        tokenGeneratedAt: res.broker.token_generated_at,
        tokenExpiresAt: res.broker.token_expires_at,
        createdAt: res.broker.created_at,
        updatedAt: res.broker.updated_at
      };
      setBrokers(prev => {
        const index = prev.findIndex(b => b.id === newBroker.id);
        if (index > -1) {
          const updated = [...prev];
          updated[index] = newBroker;
          return updated;
        }
        return [...prev, newBroker];
      });
      return newBroker;
    }
    throw new Error(res.message || 'Failed to add broker');
  };

  const deleteBroker = async (brokerId) => {
    await api.delete(`/api/v1/brokers/${brokerId}`);
    setBrokers(prev => prev.filter(b => b.id !== brokerId));
  };

  const generateDailyToken = async (brokerId) => {
    const res = await api.patch(`/api/v1/brokers/${brokerId}/token`, {});
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
    }
  };

  const generateDhanConsent = async (brokerId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/dhan/generate-consent`);
    if (res.success && res.login_url) {
      // Save brokerId to localStorage so the callback page can use it
      localStorage.setItem('dhan_pending_broker_id', brokerId);
      return res;
    }
    throw new Error(res.message || 'Failed to generate Dhan consent');
  };

  const consumeDhanConsent = async (brokerId, tokenId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/dhan/consume-consent`, { token_id: tokenId });
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
      // Clean up localStorage
      localStorage.removeItem('dhan_pending_broker_id');
    }
    return res;
  };

  const generateZerodhaLoginUrl = async (brokerId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/zerodha/login-url`);
    if (res.success && res.login_url) {
      // Save brokerId to localStorage so the callback page can use it
      localStorage.setItem('zerodha_pending_broker_id', brokerId);
      return res;
    }
    throw new Error(res.message || 'Failed to generate Zerodha login URL');
  };

  const consumeZerodhaRequestToken = async (brokerId, requestToken) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/zerodha/generate-session`, { request_token: requestToken });
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
      // Clean up localStorage
      localStorage.removeItem('zerodha_pending_broker_id');
    }
    return res;
  };

  const generateUpstoxLoginUrl = async (brokerId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/upstox/login-url`);
    if (res.success && res.login_url) {
      // Save brokerId to localStorage so the callback page can use it
      localStorage.setItem('upstox_pending_broker_id', brokerId);
      return res;
    }
    throw new Error(res.message || 'Failed to generate Upstox login URL');
  };

  const consumeUpstoxCode = async (brokerId, code) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/upstox/generate-session`, { code: code });
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
      // Clean up localStorage
      localStorage.removeItem('upstox_pending_broker_id');
    }
    return res;
  };

  const generateAngelOneLoginUrl = async (brokerId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/angelone/login-url`);
    if (res.success && res.login_url) {
      // Save brokerId to localStorage so the callback page can use it
      localStorage.setItem('angelone_pending_broker_id', brokerId);
      return res;
    }
    throw new Error(res.message || 'Failed to generate Angel One login URL');
  };

  const consumeAngelOneTokens = async (brokerId, authToken, feedToken) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/angelone/consume-tokens`, {
      auth_token: authToken,
      feed_token: feedToken
    });
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            dataAccessToken: res.broker.data_access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
      // Clean up localStorage
      localStorage.removeItem('angelone_pending_broker_id');
    }
    return res;
  };

  const generateAliceBlueLoginUrl = async (brokerId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/aliceblue/login-url`);
    if (res.success && res.login_url) {
      localStorage.setItem('aliceblue_pending_broker_id', brokerId);
      return res;
    }
    throw new Error(res.message || 'Failed to generate Alice Blue login URL');
  };

  const consumeAliceBlueCode = async (brokerId, authCode, userId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/aliceblue/generate-session`, {
      auth_code: authCode,
      user_id: userId
    });
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
      localStorage.removeItem('aliceblue_pending_broker_id');
    }
    return res;
  };

  const generateFyersLoginUrl = async (brokerId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/fyers/login-url`);
    if (res.success && res.login_url) {
      localStorage.setItem('fyers_pending_broker_id', brokerId);
      return res;
    }
    throw new Error(res.message || 'Failed to generate Fyers login URL');
  };

  const consumeFyersCode = async (brokerId, authCode) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/fyers/generate-session`, {
      auth_code: authCode
    });
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
      localStorage.removeItem('fyers_pending_broker_id');
    }
    return res;
  };

  const generateGrowwLoginUrl = async (brokerId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/groww/login-url`);
    if (res.success && res.login_url) {
      return res;
    }
    throw new Error(res.message || 'Failed to generate Groww developer URL');
  };

  const generateGrowwSession = async (brokerId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/groww/generate-session`, {});
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
    }
    return res;
  };

  const consumeGrowwCode = async (brokerId, authCode) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/groww/generate-session`, {
      auth_code: authCode
    });
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
      localStorage.removeItem('groww_pending_broker_id');
    }
    return res;
  };

  const generateZebuLoginUrl = async (brokerId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/zebu/login-url`);
    if (res.success && res.login_url) {
      localStorage.setItem('zebu_pending_broker_id', brokerId);
      return res;
    }
    throw new Error(res.message || 'Failed to generate Zebu login URL');
  };

  const consumeZebuCode = async (brokerId, code) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/zebu/generate-session`, {
      code: code
    });
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
      localStorage.removeItem('zebu_pending_broker_id');
    }
    return res;
  };

  const generateFivePaisaLoginUrl = async (brokerId) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/fivepaisa/login-url`);
    if (res.success && res.login_url) {
      localStorage.setItem('fivepaisa_pending_broker_id', brokerId);
      return res;
    }
    throw new Error(res.message || 'Failed to generate 5Paisa login URL');
  };

  const consumeFivePaisaCode = async (brokerId, requestToken) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/fivepaisa/generate-session`, {
      request_token: requestToken
    });
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
      localStorage.removeItem('fivepaisa_pending_broker_id');
    }
    return res;
  };

  const generateKotakNeoLoginUrl = async (brokerId) => {
    // Kotak Neo uses TOTP+MPIN login (no OAuth redirect), so this is a placeholder
    // The actual login is done via KotakNeoTokenModal which calls the backend directly
    localStorage.setItem('kotakneo_pending_broker_id', brokerId);
    return { success: true, broker_id: brokerId };
  };

  const consumeKotakNeoCode = async (brokerId, code) => {
    const res = await api.post(`/api/v1/brokers/${brokerId}/kotakneo/generate-session`, {
      code
    });
    if (res.success && res.broker) {
      setBrokers(prev => prev.map(b => {
        if (b.id === brokerId) {
          return {
            ...b,
            accessToken: res.broker.access_token,
            status: res.broker.status,
            tokenGeneratedAt: res.broker.token_generated_at,
            tokenExpiresAt: res.broker.token_expires_at
          };
        }
        return b;
      }));
      localStorage.removeItem('kotakneo_pending_broker_id');
    }
    return res;
  };


  // Helper method to get active Dhan broker's access token
  const getDhanAccessToken = () => {
    const dhanBroker = brokers.find(b => b.brokerName.toLowerCase() === 'dhan' && b.status === 'active');
    return dhanBroker ? dhanBroker.accessToken : null;
  };

  // Helper method to get active Dhan broker's ID
  const getDhanBrokerId = () => {
    const dhanBroker = brokers.find(b => b.brokerName.toLowerCase() === 'dhan' && b.status === 'active');
    return dhanBroker ? dhanBroker.id : null;
  };

  // Helper method to get active broker's access token by ID (or first active broker if not specified)
  const getActiveBrokerToken = (brokerId) => {
    const broker = brokerId
      ? brokers.find(b => b.id === brokerId && b.status === 'active')
      : brokers.find(b => b.status === 'active');
    return broker ? broker.accessToken : null;
  };

  // Helper method to get active broker name by ID (or first active broker if not specified)
  const getActiveBrokerName = (brokerId) => {
    const broker = brokerId
      ? brokers.find(b => b.id === brokerId && b.status === 'active')
      : brokers.find(b => b.status === 'active');
    return broker ? broker.brokerName : null;
  };

  return (
    <AuthContext.Provider value={{
      user,
      subscription,
      brokers,
      loadingBrokers,
      login,
      signup,
      logout,
      updateUser,
      changePassword,
      deleteAccount,
      updateSubscription,
      addBroker,
      deleteBroker,
      generateDailyToken,
      generateDhanConsent,
      consumeDhanConsent,
      generateZerodhaLoginUrl,
      consumeZerodhaRequestToken,
      generateUpstoxLoginUrl,
      consumeUpstoxCode,
      generateAngelOneLoginUrl,
      consumeAngelOneTokens,
      generateAliceBlueLoginUrl,
      consumeAliceBlueCode,
      generateFyersLoginUrl,
      consumeFyersCode,
      generateGrowwLoginUrl,
      generateGrowwSession,
      consumeGrowwCode,
      generateZebuLoginUrl,
      consumeZebuCode,
      generateFivePaisaLoginUrl,
      consumeFivePaisaCode,
      generateKotakNeoLoginUrl,
      consumeKotakNeoCode,
      fetchBrokers,
      getDhanAccessToken,
      getDhanBrokerId,
      getActiveBrokerToken,
      getActiveBrokerName
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
