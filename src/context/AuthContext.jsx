import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const STORAGE_KEY = 'lumina.user.v1';
const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.name === 'string' &&
      parsed.name.trim() &&
      typeof parsed.email === 'string' &&
      parsed.email.trim()
    ) {
      return { name: parsed.name.trim(), email: parsed.email.trim() };
    }
  } catch {
    // Ignore unreadable or blocked localStorage.
  }
  return null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [loginOpen, setLoginOpen] = useState(false);
  const userRef = useRef(user);
  const pendingActionRef = useRef(null);

  const applyUser = useCallback((next) => {
    userRef.current = next;
    setUser(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // The demo profile still works for this tab when storage is blocked.
    }
  }, []);

  const openLogin = useCallback(() => {
    pendingActionRef.current = null;
    setLoginOpen(true);
  }, []);

  const closeLogin = useCallback(() => {
    pendingActionRef.current = null;
    setLoginOpen(false);
  }, []);

  const signIn = useCallback(
    ({ name, email }) => {
      const next = { name: String(name).trim(), email: String(email).trim() };
      applyUser(next);
      setLoginOpen(false);
      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      if (pending) pending(next);
    },
    [applyUser]
  );

  const signOut = useCallback(() => {
    pendingActionRef.current = null;
    applyUser(null);
  }, [applyUser]);

  const requireAuth = useCallback((action) => {
    if (userRef.current) {
      action(userRef.current);
      return;
    }
    pendingActionRef.current = action;
    setLoginOpen(true);
  }, []);

  const value = useMemo(
    () => ({ user, signIn, signOut, requireAuth, loginOpen, openLogin, closeLogin }),
    [user, signIn, signOut, requireAuth, loginOpen, openLogin, closeLogin]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
