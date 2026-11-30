import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { clearAssistantConfig } from './assistant';
import { setActiveOwner } from './api';
import { applyPendingOnboarding } from './onboarding';
import { persister, queryClient } from './query';
import { supabase, supabaseConfigured } from './supabase';

type AuthState = {
  session: Session | null;
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // El dueño de la tienda local: `shop_owner` para colaboradores, o el propio
  // usuario. Se fija antes de renderizar a los hijos para que sus consultas ya
  // tengan la clave correcta.
  const assignedOwner = session?.user.app_metadata?.shop_owner;
  setActiveOwner(
    typeof assignedOwner === 'string' ? assignedOwner : (session?.user.id ?? null),
  );

  // Fija la sesión y materializa el onboarding (primera tienda) antes de que
  // las pantallas consulten la tienda local. Así se evita que el seed la pise.
  function commitSession(next: Session | null) {
    if (next) void applyPendingOnboarding(next).catch(() => undefined);
    setSession(next);
  }

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      commitSession(data.session);
      setLoading(false);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        commitSession(nextSession);
      },
    );
    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  // Al volver a primer plano el access token puede haber caducado. `getSession`
  // lo renueva si es necesario y actualiza la sesión del contexto.
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void client.auth.getSession().then(({ data }) => {
        commitSession(data.session);
      });
    });
    return () => subscription.remove();
  }, []);


  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error('Configura Supabase antes de iniciar sesión.');
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error('Correo o contraseña incorrectos.');
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    await clearAssistantConfig();
    queryClient.clear();
    await persister.removeClient();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      session,
      loading,
      configured: supabaseConfigured,
      signIn,
      signOut,
    }),
    [session, loading, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
