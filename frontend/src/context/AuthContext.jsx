import React, { createContext, useContext, useState } from 'react';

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
    return LOGGED_OUT;
  }

  return {
    user: { id: payload.id, role: payload.role },
    token,
    isAuthenticated: true,
  };
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(initState);

  /**
   * Persist the token, decode the payload, and update context state.
   * Rejects the token if it is malformed or already expired.
   */
  function login(token) {
    const payload = getValidPayload(token);
    if (!payload) return;

    localStorage.setItem('token', token);
    setAuthState({
      user: { id: payload.id, role: payload.role },
      token,
      isAuthenticated: true,
    });
  }

  /**
   * Remove the token and clear context state.
   */
  function logout() {
    localStorage.removeItem('token');
    setAuthState(LOGGED_OUT);
  }

  return (
    <AuthContext.Provider
      value={{
        user: authState.user,
        token: authState.token,
        isAuthenticated: authState.isAuthenticated,
        login,
        logout,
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
