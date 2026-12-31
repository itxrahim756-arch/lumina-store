import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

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

function mapSupabaseUser(sbUser) {
  if (!sbUser) return null;
  const email = sbUser.email || '';
  const metaName = sbUser.user_metadata?.name || sbUser.user_metadata?.full_name || '';
  const name = metaName.trim() || email.split('@')[0] || 'Account';
  return { id: sbUser.id, name, email };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (isSupabaseConfigured ? null : readStoredUser()));
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [loginOpen, setLoginOpen] = useState(false);
  const userRef = useRef(user);
  const pendingActionRef = useRef(null);

  const applyUser = useCallback((next) => {
    userRef.current = next;
    setUser(next);
    if (!isSupabaseConfigured) {
      try {
        if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        else localStorage.removeItem(STORAGE_KEY);
      } catch {
        // The demo profile still works for this tab when storage is blocked.
      }
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const mapped = mapSupabaseUser(data?.session?.user);
        userRef.current = mapped;
        setUser(mapped);
        setAuthReady(true);
      })
      .catch(() => {
        if (mounted) setAuthReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const mapped = mapSupabaseUser(session?.user);
      userRef.current = mapped;
      setUser(mapped);
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const openLogin = useCallback(() => {
    pendingActionRef.current = null;
    setLoginOpen(true);
  }, []);

  const closeLogin = useCallback(() => {
    pendingActionRef.current = null;
    setLoginOpen(false);
  }, []);

  const finishLogin = useCallback(
    (next) => {
      applyUser(next);
      setLoginOpen(false);
      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      if (pending) pending(next);
    },
    [applyUser]
  );

  const signIn = useCallback(
    async ({ name, email, password }) => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: String(email).trim(),
          password: String(password),
        });
        if (error) throw error;
        const next = mapSupabaseUser(data.user);
        finishLogin(next);
        return next;
      }
      const next = { name: String(name).trim(), email: String(email).trim() };
      finishLogin(next);
      return next;
    },
    [finishLogin]
  );

  const signUp = useCallback(
    async ({ name, email, password }) => {
      if (!isSupabaseConfigured || !supabase) {
        return signIn({ name, email, password });
      }
      const { data, error } = await supabase.auth.signUp({
        email: String(email).trim(),
        password: String(password),
        options: {
          data: { name: String(name).trim() },
        },
      });
      if (error) throw error;
      if (data.session?.user) {
        const next = mapSupabaseUser(data.session.user);
        finishLogin(next);
        return { user: next, needsEmailConfirmation: false };
      }
      return { user: null, needsEmailConfirmation: true };
    },
    [finishLogin, signIn]
  );

  const signOut = useCallback(async () => {
    pendingActionRef.current = null;
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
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
    () => ({
      user,
      authReady,
      isSupabaseAuth: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      requireAuth,
      loginOpen,
      openLogin,
      closeLogin,
    }),
    [user, authReady, signIn, signUp, signOut, requireAuth, loginOpen, openLogin, closeLogin]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
