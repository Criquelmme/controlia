import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PASSWORD_MIN_LENGTH, isPasswordValid } from '@controlia/domain';
import { Button, Card, PasswordField, SectionTitle } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, spacing } from '@/theme';

type LinkState =
  | { status: 'loading' }
  | { status: 'ready'; email: string | null }
  | { status: 'invalid'; message: string };

/** Lee parámetros del query o del fragmento (`#access_token=...`). */
function readParams(url: string): Record<string, string> {
  const source = url.includes('#')
    ? url.slice(url.indexOf('#') + 1)
    : url.includes('?')
      ? url.slice(url.indexOf('?') + 1)
      : '';
  const params: Record<string, string> = {};
  for (const pair of source.split('&')) {
    if (!pair) continue;
    const [rawKey, rawValue = ''] = pair.split('=');
    try {
      params[decodeURIComponent(rawKey)] = decodeURIComponent(
        rawValue.replace(/\+/g, ' '),
      );
    } catch {
      params[rawKey] = rawValue;
    }
  }
  return params;
}

/**
 * Destino del enlace de recuperación de Supabase. Convierte los tokens del
 * deep link en una sesión temporal y permite guardar la nueva contraseña.
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const [link, setLink] = useState<LinkState>({ status: 'loading' });
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [saving, setSaving] = useState(false);
  const repeatRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    let active = true;
    let handled = false;

    async function handleUrl(url: string | null | undefined) {
      if (!url || handled || !url.includes('reset-password')) return;
      handled = true;
      if (!supabase) {
        if (active) {
          setLink({
            status: 'invalid',
            message: 'La app no tiene configurado Supabase.',
          });
        }
        return;
      }

      const params = readParams(url);
      if (params.error || params.error_description) {
        if (active) {
          setLink({
            status: 'invalid',
            message:
              params.error_description ||
              'El enlace no es válido o ya expiró. Pide uno nuevo.',
          });
        }
        return;
      }

      try {
        if (params.code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(
            params.code,
          );
          if (error) throw error;
          if (active) {
            setLink({ status: 'ready', email: data.session?.user.email ?? null });
          }
          return;
        }
        if (!params.access_token || !params.refresh_token) {
          throw new Error('El enlace está incompleto. Pide uno nuevo.');
        }
        const { data, error } = await supabase.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        });
        if (error) throw error;
        if (active) {
          setLink({ status: 'ready', email: data.session?.user.email ?? null });
        }
      } catch (error) {
        if (active) {
          setLink({
            status: 'invalid',
            message:
              error instanceof Error
                ? error.message
                : 'No pudimos validar el enlace. Pide uno nuevo.',
          });
        }
      }
    }

    void Linking.getInitialURL().then((url) => void handleUrl(url));
    const subscription = Linking.addEventListener('url', ({ url }) => {
      void handleUrl(url);
    });
    // Si el enlace llegó con la app ya abierta, Expo Router pudo navegar sin
    // disparar un evento nuevo: revisamos también la URL actual tras montar.
    const timeout = setTimeout(() => {
      if (!handled) void Linking.getInitialURL().then((url) => void handleUrl(url));
    }, 600);
    return () => {
      active = false;
      clearTimeout(timeout);
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (link.status !== 'loading') return;
    // Sin enlace en la URL inicial (p. ej. se abrió la ruta a mano).
    const timer = setTimeout(() => {
      setLink((current) =>
        current.status === 'loading'
          ? {
              status: 'invalid',
              message:
                'Abre el enlace que enviamos a tu correo para restablecer la contraseña.',
            }
          : current,
      );
    }, 2500);
    return () => clearTimeout(timer);
  }, [link.status]);

  async function save() {
    if (!supabase) return;
    if (!isPasswordValid(password)) {
      Alert.alert(
        'Contraseña incompleta',
        `Debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres y un símbolo (! @ # $ %).`,
      );
      return;
    }
    if (password !== repeat) {
      Alert.alert('No coinciden', 'Escribe la misma contraseña dos veces.');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      await signOut();
      router.replace('/login');
      Alert.alert(
        'Contraseña actualizada',
        'Ya puedes iniciar sesión con tu nueva contraseña.',
      );
    } catch (error) {
      Alert.alert(
        'No pudimos cambiar la contraseña',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (link.status === 'loading') {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.hint}>Validando enlace…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (link.status === 'invalid') {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          <SectionTitle
            title="Enlace inválido"
            subtitle="No pudimos validar el enlace de recuperación."
          />
          <Card style={styles.card}>
            <Text style={styles.error}>{link.message}</Text>
            <Button
              label="Pedir otro enlace"
              onPress={() => router.replace('/forgot-password')}
            />
            <Button
              label="Volver a iniciar sesión"
              variant="ghost"
              onPress={() => router.replace('/login')}
            />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <SectionTitle
            title="Nueva contraseña"
            subtitle={
              link.email
                ? `Crea una contraseña nueva para ${link.email}.`
                : 'Crea una contraseña nueva para tu cuenta.'
            }
          />
          <Card style={styles.card}>
            <PasswordField
              label="Nueva contraseña"
              value={password}
              onChangeText={setPassword}
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder={`Mínimo ${PASSWORD_MIN_LENGTH} caracteres y un símbolo`}
              minLength={PASSWORD_MIN_LENGTH}
              invalid={password.length > 0 && !isPasswordValid(password)}
              returnKeyType="next"
              onSubmitEditing={() => repeatRef.current?.focus()}
            />
            <PasswordField
              label="Repite la contraseña"
              value={repeat}
              onChangeText={setRepeat}
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder="Repite tu contraseña"
              showCounter={false}
              invalid={repeat.length > 0 && repeat !== password}
              returnKeyType="done"
              onSubmitEditing={() => void save()}
              inputRef={repeatRef}
            />
            <Button
              label={saving ? 'Guardando…' : 'Guardar contraseña'}
              loading={saving}
              onPress={() => void save()}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: { gap: 2 },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  error: { fontSize: 14, color: colors.red, lineHeight: 20, marginBottom: spacing.sm },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
});
