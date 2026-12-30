import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AUTH_STORAGE_KEY, fetchCurrentUser, loginUser, registerUser } from '../services/api';

const AuthContext = createContext(null);

function readStoredSession() {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.token === 'string' && parsed.user) {
      return { token: parsed.token, user: parsed.user };
    }
  } catch {
    // ignore storage errors
  }
  return { token: null, user: null };
}

function writeStoredSession(session) {
  try {
    if (!session || !session.token) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readStoredSession());
  const [verifying, setVerifying] = useState(() => Boolean(readStoredSession().token));

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!session.token) {
        setVerifying(false);
        return;
      }
      try {
        const data = await fetchCurrentUser();
        if (active && data?.user) {
          const next = { token: session.token, user: data.user };
          setSession(next);
          writeStoredSession(next);
        }
      } catch (err) {
        // Clear session only when the server explicitly rejects the token (401).
        // If Render is waking or offline, keep the cached session until reachable.
        if (active && err?.response?.status === 401) {
          setSession({ token: null, user: null });
          writeStoredSession(null);
        }
      } finally {
        if (active) setVerifying(false);
      }
    }
    verify();
    return () => {
      active = false;
    };
    // Verify once on mount for an existing stored token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await loginUser({ email, password });
    const next = { token: data.token, user: data.user };
    writeStoredSession(next);
    setSession(next);
    return next.user;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const data = await registerUser({ name, email, password });
    const next = { token: data.token, user: data.user };
    writeStoredSession(next);
    setSession(next);
    return next.user;
  }, []);

  const logout = useCallback(() => {
    writeStoredSession(null);
    setSession({ token: null, user: null });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: session.user,
        token: session.token,
        isAuthenticated: Boolean(session.token && session.user),
        verifying,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
