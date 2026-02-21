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
    return LOGGED_OUT;
  }

  // Restore onboardingComplete from localStorage; non-participants are always considered complete.
  const stored = localStorage.getItem('onboardingComplete');
  const onboardingComplete = payload.role !== 'participant' ? true : stored !== 'false';

  return {
    user: { id: payload.sub, role: payload.role, onboardingComplete },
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
   */
  async function login(token) {
    const payload = getValidPayload(token);
    if (!payload) return '/';

    localStorage.setItem('token', token);

    if (payload.role === 'participant') {
      let onboardingComplete = true;
      try {
        const res = await api.get('/participants/profile', {
          headers: { Authorization: `Bearer ${token}` },
        });
        onboardingComplete = res.data?.user?.onboardingComplete !== false;
      } catch {
        // fall through — treat as complete to avoid blocking returning users
      }
      localStorage.setItem('onboardingComplete', onboardingComplete ? 'true' : 'false');
      setAuthState({
        user: { id: payload.sub, role: payload.role, onboardingComplete },
        token,
        isAuthenticated: true,
      });
      return onboardingComplete ? '/participant' : '/participant/onboarding';
    }

    localStorage.removeItem('onboardingComplete');
    setAuthState({
      user: { id: payload.sub, role: payload.role, onboardingComplete: true },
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
    setAuthState(LOGGED_OUT);
  }

  function setOnboardingComplete() {
    localStorage.setItem('onboardingComplete', 'true');
    setAuthState((prev) => ({
      ...prev,
      user: { ...prev.user, onboardingComplete: true },
    }));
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
