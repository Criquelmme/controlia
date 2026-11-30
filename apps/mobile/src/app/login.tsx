import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Field } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors, radius, spacing } from '@/theme';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, configured } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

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
      await signIn(email, password);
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
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding">
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.brandMark} />
          <Text style={styles.brand}>controlia</Text>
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
              placeholder="persona@correo.cl"
            />
            <Field
              label="Contraseña"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              placeholder="Tu contraseña"
            />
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
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  brandMark: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.primary,
    marginBottom: spacing.sm,
  },
  brand: {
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
  warning: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.amber,
  },
  warningTitle: { fontWeight: '700', color: '#93370D', marginBottom: 4 },
  warningText: { color: '#93370D', fontSize: 13, lineHeight: 19 },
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
