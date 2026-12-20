import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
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
  needsVerification: boolean;
  verificationChannel: 'email' | 'whatsapp' | null;
  markVerified: () => Promise<void>;
  signIn: (email: string, password: string, captchaToken?: string) => Promise<void>;
  requestPasswordReset: (email: string, captchaToken?: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export const PASSWORD_RESET_REDIRECT = 'controlia://reset-password';

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // El dueño de la tienda local: `shop_owner` para colaboradores, o el propio
  // usuario. Se fija en un layout effect y los hijos no se renderizan hasta que
  // el valor global quedó aplicado, para que sus consultas usen la clave
  // correcta (sin efectos secundarios durante el render).
  const owner = useMemo(() => {
    const assigned = session?.user.app_metadata?.shop_owner;
    return typeof assigned === 'string' ? assigned : (session?.user.id ?? null);
  }, [session]);
  const [committedOwner, setCommittedOwner] = useState<string | null | undefined>(
    undefined,
  );
  useLayoutEffect(() => {
    setActiveOwner(owner);
    setCommittedOwner(owner);
  }, [owner]);
  const ownerReady = committedOwner === owner;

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


  const needsVerification =
    session?.user.user_metadata?.needsVerification === true;

  const rawChannel = session?.user.user_metadata?.verificationChannel;
  const verificationChannel: 'email' | 'whatsapp' | null =
    rawChannel === 'email' || rawChannel === 'whatsapp' ? rawChannel : null;

  const markVerified = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.updateUser({
      data: {
        needsVerification: false,
      },
    });
    if (error) throw new Error('No pudimos guardar la verificación.');
  }, []);

  const signIn = useCallback(
    async (email: string, password: string, captchaToken?: string) => {
      if (!supabase) throw new Error('Configura Supabase antes de iniciar sesión.');
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
        options: captchaToken ? { captchaToken } : undefined,
      });
      if (error) {
        if (/captcha/i.test(error.message)) {
          throw new Error(
            'No pudimos validar la verificación de seguridad. Intenta de nuevo.',
          );
        }
        throw new Error('Correo o contraseña incorrectos.');
      }
    },
    [],
  );

  const requestPasswordReset = useCallback(
    async (email: string, captchaToken?: string) => {
      if (!supabase) throw new Error('Configura Supabase antes de continuar.');
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: PASSWORD_RESET_REDIRECT,
        ...(captchaToken ? { captchaToken } : {}),
      });
      if (error) {
        if (/rate limit|too many|security/i.test(error.message)) {
          throw new Error(
            'Pediste demasiados correos. Espera unos minutos e intenta de nuevo.',
          );
        }
        throw new Error('No pudimos enviar el correo de recuperación. Intenta nuevamente.');
      }
    },
    [],
  );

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
      needsVerification,
      verificationChannel,
      markVerified,
      signIn,
      requestPasswordReset,
      signOut,
    }),
    [
      session,
      loading,
      needsVerification,
      verificationChannel,
      markVerified,
      signIn,
      requestPasswordReset,
      signOut,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {ownerReady ? children : null}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
