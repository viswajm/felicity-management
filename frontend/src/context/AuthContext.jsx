import React, { createContext, useContext, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

const LOGGED_OUT = { user: null, token: null, isAuthenticated: false };

/**
 * Decode a JWT's payload using atob() — no signature verification.
 * Returns the parsed payload object, or null if the token is malformed.
 */
function decodeToken(token) {
  try {
    const payloadB64 = token.split('.')[1];
    // Replace URL-safe base64 chars and pad to a multiple of 4
    const padded = payloadB64.replace(/-/g, '+').replace(/_/g, '/');
    const jsonStr = atob(padded);
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

/**
 * Decode token and validate the exp claim.
 * Returns the payload if valid and not expired, otherwise null.
 */
function getValidPayload(token) {
  const payload = decodeToken(token);
  if (!payload) return null;
  // exp is seconds since Unix epoch; Date.now() is milliseconds
  if (!payload.exp || payload.exp * 1000 < Date.now()) return null;
  return payload;
}

function initState() {
  const token = localStorage.getItem('token');
  if (!token) return LOGGED_OUT;

  const payload = getValidPayload(token);
  if (!payload) {
    localStorage.removeItem('token');
    localStorage.removeItem('onboardingComplete');
    localStorage.removeItem('displayName');
    return LOGGED_OUT;
  }

  // Restore onboardingComplete from localStorage; non-participants are always considered complete.
  const stored = localStorage.getItem('onboardingComplete');
  const onboardingComplete = payload.role !== 'participant' ? true : stored !== 'false';
  const displayName = localStorage.getItem('displayName') || '';

  return {
    user: { id: payload.sub, role: payload.role, onboardingComplete, displayName },
    token,
    isAuthenticated: true,
  };
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(initState);

  /**
   * Persist the token, decode the payload, and update context state.
   * Rejects the token if it is malformed or already expired.
   * Returns the redirect path based on role and onboarding status.
   * @param {string} token - JWT token
   * @param {object} [userData] - Optional user data from login API response (contains firstName, lastName, etc.)
   */
  async function login(token, userData) {
    const payload = getValidPayload(token);
    if (!payload) return '/';

    localStorage.setItem('token', token);

    // Compute displayName from userData or API
    let displayName = '';
    if (userData) {
      if (userData.firstName) {
        displayName = userData.lastName ? `${userData.firstName} ${userData.lastName}` : userData.firstName;
      } else if (userData.organizerName) {
        displayName = userData.organizerName;
      } else if (payload.role === 'admin') {
        displayName = 'Admin';
      }
    }

    if (payload.role === 'participant') {
      let onboardingComplete = userData?.onboardingComplete !== undefined ? Boolean(userData.onboardingComplete) : true;
      if (userData?.onboardingComplete === undefined || !displayName) {
        try {
          const res = await api.get('/participants/profile', {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (userData?.onboardingComplete === undefined) {
            onboardingComplete = res.data?.user?.onboardingComplete !== false;
          }
          if (!displayName && res.data?.user) {
            const u = res.data.user;
            displayName = u.lastName ? `${u.firstName} ${u.lastName}` : (u.firstName || '');
          }
        } catch {
          // fall through — treat as complete to avoid blocking returning users
        }
      }
      localStorage.setItem('onboardingComplete', onboardingComplete ? 'true' : 'false');
      localStorage.setItem('displayName', displayName);
      setAuthState({
        user: { id: payload.sub, role: payload.role, onboardingComplete, displayName },
        token,
        isAuthenticated: true,
      });
      return onboardingComplete ? '/participant' : '/participant/onboarding';
    }

    localStorage.removeItem('onboardingComplete');
    localStorage.setItem('displayName', displayName);
    setAuthState({
      user: { id: payload.sub, role: payload.role, onboardingComplete: true, displayName },
      token,
      isAuthenticated: true,
    });

    const ROLE_ROUTES = { organizer: '/organizer', admin: '/admin' };
    return ROLE_ROUTES[payload.role] ?? '/';
  }

  /**
   * Remove the token and clear context state.
   */
  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('onboardingComplete');
    localStorage.removeItem('displayName');
    setAuthState(LOGGED_OUT);
  }

  function setOnboardingComplete() {
    localStorage.setItem('onboardingComplete', 'true');
    setAuthState((prev) => ({
      ...prev,
      user: { ...prev.user, onboardingComplete: true },
    }));
  }

  function updateDisplayName(displayName) {
    const nextName = (displayName || '').trim();
    localStorage.setItem('displayName', nextName);
    setAuthState((prev) => (prev.user ? {
      ...prev,
      user: { ...prev.user, displayName: nextName },
    } : prev));
  }

  return (
    <AuthContext.Provider
      value={{
        user: authState.user,
        token: authState.token,
        isAuthenticated: authState.isAuthenticated,
        login,
        logout,
        setOnboardingComplete,
        updateDisplayName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export default AuthContext;
