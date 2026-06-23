const API_BASE_URL = import.meta.env.VITE_API_URL || (
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:8000'
    : `${window.location.protocol}//${window.location.host}`
);

let isRefreshing = false;
let refreshSubscribers = [];

const subscribeTokenRefresh = (callback) => {
  refreshSubscribers.push(callback);
};

const onRefreshed = (access_token) => {
  refreshSubscribers.forEach(callback => callback(access_token));
  refreshSubscribers = [];
};

/**
 * Decodes a JWT token and returns the payload.
 * @param {string} token - The JWT token
 * @returns {object|null} The decoded payload or null if invalid
 */
const decodeToken = (token) => {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));

    return JSON.parse(jsonPayload);
  } catch (e) {
    return null;
  }
};

/**
 * Sets the access token in localStorage and also stores its expiration time.
 * @param {string} token - The JWT access token
 */
const setAccessToken = (token) => {
  try {
    const payload = decodeToken(token);
    if (payload && payload.exp) {
      const expiresAt = payload.exp * 1000; // convert to milliseconds
      localStorage.setItem('touchx_access_token', token);
      localStorage.setItem('touchx_access_token_expiresAt', expiresAt.toString());
    } else {
      // If we can't decode, still store the token but without expiration
      localStorage.setItem('touchx_access_token', token);
      localStorage.removeItem('touchx_access_token_expiresAt');
    }
  } catch (e) {
    console.error('Failed to set access token:', e);
    localStorage.setItem('touchx_access_token', token);
    localStorage.removeItem('touchx_access_token_expiresAt');
  }
};

/**
 * Gets the access token expiration time from localStorage.
 * @returns {number|null} Expiration time in milliseconds since epoch, or null if not set/invalid
 */
const getAccessTokenExpiration = () => {
  const expiresAt = localStorage.getItem('touchx_access_token_expiresAt');
  return expiresAt ? parseInt(expiresAt, 10) : null;
};

/**
 * Checks if the access token is expired or will expire soon (within 5 minutes).
 * @returns {boolean} True if token is expired or expiring soon
 */
const isTokenExpiredOrExpiringSoon = () => {
  const expiresAt = getAccessTokenExpiration();
  if (!expiresAt) return true; // No expiration info, treat as expired

  const now = Date.now();
  const fiveMinutes = 5 * 60 * 1000; // 5 minutes in milliseconds
  return expiresAt - now <= fiveMinutes;
};

/**
 * Custom wrapper around fetch to handle API calls to the FastAPI backend.
 * Automatically injects the Authorization header if a token exists in localStorage.
 * Handles 401 responses by attempting to refresh the access token using the refresh token.
 */
async function request(endpoint, options = {}) {
  // If token is expired or expiring soon, try to refresh it first
  if (localStorage.getItem('touchx_refresh_token') && isTokenExpiredOrExpiringSoon()) {
    try {
      await refreshAccessToken();
    } catch (err) {
      console.warn('Failed to refresh token:', err);
      // Continue with the request - might still work if token is actually valid
    }
  }

  const token = localStorage.getItem('touchx_access_token');

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const config = {
    ...options,
    headers,
  };

  if (options.body && typeof options.body === 'object') {
    config.body = JSON.stringify(options.body);
  }

  let response = await fetch(`${API_BASE_URL}${endpoint}`, config);

  // If we get a 401 and we are not already refreshing, try to refresh the token
  const isAuthEndpoint = endpoint.includes('/api/v1/auth/login') ||
                         endpoint.includes('/api/v1/auth/signup') ||
                         endpoint.includes('/api/v1/auth/refresh');

  if (response.status === 401 && !isRefreshing && !options._retry && !isAuthEndpoint) {
    isRefreshing = true;

    try {
      const refreshToken = localStorage.getItem('touchx_refresh_token');
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const refreshResponse = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken })
      });

      if (refreshResponse.ok) {
        const data = await refreshResponse.json();
        setAccessToken(data.access_token);
        localStorage.setItem('touchx_refresh_token', data.refresh_token);

        // Update the token in the header and retry the original request
        onRefreshed(data.access_token);

        // Retry the original request with the new token
        const retryConfigs = new Headers(headers);
        retryConfigs.set('Authorization', `Bearer ${data.access_token}`);
        const retryConfig = { ...options, headers: retryConfigs, _retry: true };

        if (options.body && typeof options.body === 'object') {
          retryConfig.body = JSON.stringify(options.body);
        }

        response = await fetch(`${API_BASE_URL}${endpoint}`, retryConfig);
      } else {
        // If refresh fails, logout the user
        throw new Error('Refresh token expired or invalid');
      }
    } catch (err) {
      console.error('Token refresh failed:', err);
      // We don't logout here because we might be in a component that handles logout
      // Instead, we reject the promise and let the caller handle it
      isRefreshing = false;
      throw err;
    } finally {
      isRefreshing = false;
    }
  }

  let data;
  try {
    data = await response.json();
    // Log sandbox/live mode detection for trading endpoints
    if (response.url && response.url.includes('/api/v1/trading/')) {
      console.log('API TRADING RESPONSE:', {
        url: response.url,
        status: response.status,
        isSandbox: data?.success === true && data.hasOwnProperty('success') && !data.success,
        hasOrders: data.orders?.length || 0,
        hasPositions: data.positions?.length || 0,
        hasHoldings: data.holdings?.length || 0,
        timestamp: new Date().toISOString()
      });
    }
  } catch (err) {
    data = null;
  }

  if (!response.ok) {
    let errorMessage = `HTTP error ${response.status}`;
    if (data) {
      if (data.detail !== undefined && data.detail !== null) {
        if (typeof data.detail === 'string') {
          errorMessage = data.detail;
        } else if (Array.isArray(data.detail)) {
          errorMessage = data.detail
            .map(item => {
              if (item && typeof item === 'object') {
                const msg = item.msg || item.message;
                if (msg) {
                  if (Array.isArray(item.loc) && item.loc.length > 0) {
                    const field = item.loc.filter(p => p !== 'body' && p !== 'query' && p !== 'header').join('.');
                    return field ? `${field}: ${msg}` : msg;
                  }
                  return msg;
                }
                return JSON.stringify(item);
              }
              return String(item);
            })
            .filter(Boolean)
            .join(', ');
        } else if (typeof data.detail === 'object') {
          errorMessage = data.detail.message || data.detail.msg || JSON.stringify(data.detail);
        } else {
          errorMessage = String(data.detail);
        }
      } else if (data.message !== undefined && data.message !== null) {
        if (typeof data.message === 'string') {
          errorMessage = data.message;
        } else if (Array.isArray(data.message)) {
          errorMessage = data.message
            .map(item => (item && typeof item === 'object') ? (item.msg || item.message || JSON.stringify(item)) : String(item))
            .filter(Boolean)
            .join(', ');
        } else if (typeof data.message === 'object') {
          errorMessage = data.message.message || data.message.msg || JSON.stringify(data.message);
        } else {
          errorMessage = String(data.message);
        }
      }
    }
    // Final safety: ensure errorMessage is always a plain string
    if (typeof errorMessage !== 'string') {
      errorMessage = JSON.stringify(errorMessage);
    }
    const error = new Error(errorMessage);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

/**
 * Function to manually refresh the access token using the refresh token.
 * Returns a promise that resolves when the token is refreshed.
 */
const refreshAccessToken = () => {
  return new Promise((resolve, reject) => {
    if (isRefreshing) {
      // Subscribe to the refresh completion
      subscribeTokenRefresh((newToken) => {
        resolve(newToken);
      });
    } else {
      isRefreshing = true;

      const refreshToken = localStorage.getItem('touchx_refresh_token');
      if (!refreshToken) {
        isRefreshing = false;
        reject(new Error('No refresh token available'));
        return;
      }

      fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken })
      })
      .then(response => {
        if (!response.ok) {
          throw new Error('Refresh token expired or invalid');
        }
        return response.json();
      })
      .then(data => {
        setAccessToken(data.access_token);
        localStorage.setItem('touchx_refresh_token', data.refresh_token);
        onRefreshed(data.access_token);
        isRefreshing = false;
        resolve(data.access_token);
      })
      .catch(err => {
        isRefreshing = false;
        reject(err);
      });
    }
  });
};

export const api = {
  get: (endpoint, options) => request(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options) => request(endpoint, { ...options, method: 'POST', body }),
  put: (endpoint, body, options) => request(endpoint, { ...options, method: 'PUT', body }),
  patch: (endpoint, body, options) => request(endpoint, { ...options, method: 'PATCH', body }),
  delete: (endpoint, options) => request(endpoint, { ...options, method: 'DELETE' }),
  refreshAccessToken
};