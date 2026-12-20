import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Field, PasswordField } from '@/components/ui';
import { useCaptcha } from '@/components/turnstile';
import { useAuth } from '@/lib/auth';
import { colors, gradient, radius, spacing } from '@/theme';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, configured } = useAuth();
  const { request: requestCaptcha } = useCaptcha();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  async function submit() {
    if (!configured) {
      Alert.alert(
        'Falta configurar Supabase',
        'Copia apps/mobile/.env.example a .env y completa la URL y la publishable key.',
      );
      return;
    }
    if (!email.trim() || !password) {
      Alert.alert('Faltan datos', 'Ingresa tu correo y contraseña.');
      return;
    }
    setBusy(true);
    try {
      const captchaToken = await requestCaptcha();
      await signIn(email, password, captchaToken);
    } catch (error) {
      Alert.alert(
        'No pudimos iniciar sesión',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#0C2B22', colors.background]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 0.7 }}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled">
            <View style={styles.brand}>
              <LinearGradient
                colors={gradient.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.brandMark}>
                <Text style={styles.brandMarkLetter}>C</Text>
              </LinearGradient>
              <Text style={styles.brandName}>Controlia</Text>
            </View>
            <Text style={styles.title}>Tu tienda, en orden.</Text>
            <Text style={styles.subtitle}>
              Inventario, pedidos, entregas y cobros desde tu teléfono.
            </Text>

            <Card style={styles.card}>
              <Field
                label="Correo electrónico"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                placeholder="persona@correo.cl"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
              <PasswordField
                label="Contraseña"
                value={password}
                onChangeText={setPassword}
                autoComplete="password"
                placeholder="Tu contraseña"
                returnKeyType="done"
                onSubmitEditing={() => void submit()}
                inputRef={passwordRef}
              />
              <View style={styles.forgotRow}>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() =>
                    router.push({
                      pathname: '/forgot-password',
                      params: { email: email.trim() },
                    })
                  }>
                  <Text style={styles.forgotLink}>¿Olvidaste tu contraseña?</Text>
                </Pressable>
              </View>
              <Button
                label={busy ? 'Entrando…' : 'Iniciar sesión'}
                onPress={() => void submit()}
                loading={busy}
              />
            </Card>

            {!configured ? (
              <Card style={styles.warning}>
                <Text style={styles.warningTitle}>Configuración pendiente</Text>
                <Text style={styles.warningText}>
                  Agrega EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en
                  apps/mobile/.env. La API usa EXPO_PUBLIC_API_URL.
                </Text>
              </Card>
            ) : null}

            <View style={styles.registerRow}>
              <Text style={styles.registerText}>¿No tienes cuenta?</Text>
              <Pressable onPress={() => router.push('/onboarding')} hitSlop={8}>
                <Text style={styles.registerLink}>Crear cuenta</Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  safe: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  brandMark: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkLetter: {
    color: colors.white,
    fontSize: 22,
    fontWeight: '800',
  },
  brandName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.3,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.8,
    lineHeight: 40,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textMuted,
    lineHeight: 23,
    marginBottom: spacing.lg,
  },
  card: { gap: spacing.xs },
  forgotRow: { alignItems: 'flex-end', marginBottom: spacing.xs },
  forgotLink: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  warning: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.amber,
  },
  warningTitle: { fontWeight: '700', color: colors.amber, marginBottom: 4 },
  warningText: { color: colors.amber, fontSize: 13, lineHeight: 19 },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.sm,
  },
  registerText: { color: colors.textMuted, fontSize: 14 },
  registerLink: { color: colors.primary, fontWeight: '700', fontSize: 14 },
});
