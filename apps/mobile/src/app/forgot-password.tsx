import { useLocalSearchParams, useRouter } from 'expo-router';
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
import { Button, Card, Field, SectionTitle } from '@/components/ui';
import { useCaptcha } from '@/components/turnstile';
import { useAuth } from '@/lib/auth';
import { colors, spacing } from '@/theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Solicitud del enlace de recuperación. Supabase envía el correo con el
 * enlace que vuelve a la app mediante `controlia://reset-password`.
 */
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const { requestPasswordReset, configured } = useAuth();
  const { request: requestCaptcha } = useCaptcha();
  const [email, setEmail] = useState(
    typeof params.email === 'string' ? params.email : '',
  );
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (!configured) {
      Alert.alert(
        'Falta configurar Supabase',
        'La app no tiene URL ni publishable key de Supabase.',
      );
      return;
    }
    const value = email.trim();
    if (!EMAIL_PATTERN.test(value)) {
      Alert.alert('Correo inválido', 'Ingresa el correo de tu cuenta.');
      return;
    }
    setSending(true);
    try {
      const captchaToken = await requestCaptcha();
      await requestPasswordReset(value, captchaToken);
      setSent(true);
    } catch (error) {
      Alert.alert(
        'No pudimos enviar el correo',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
    } finally {
      setSending(false);
    }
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
            title="Recuperar contraseña"
            subtitle="Te enviaremos un enlace a tu correo para crear una contraseña nueva."
          />

          {sent ? (
            <Card style={styles.card}>
              <Text style={styles.sentTitle}>Revisa tu correo</Text>
              <Text style={styles.hint}>
                Si existe una cuenta con {email.trim()}, recibirás un enlace para
                restablecer tu contraseña. Revisa también la carpeta de spam.
              </Text>
              <Button
                label="Volver a iniciar sesión"
                onPress={() => router.replace('/login')}
              />
              <Button
                label="Usar otro correo"
                variant="ghost"
                onPress={() => setSent(false)}
              />
            </Card>
          ) : (
            <Card style={styles.card}>
              <Field
                label="Correo electrónico"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                placeholder="persona@correo.cl"
                returnKeyType="send"
                onSubmitEditing={() => void submit()}
              />
              <Button
                label={sending ? 'Enviando…' : 'Enviar enlace'}
                loading={sending}
                onPress={() => void submit()}
              />
              <Text style={styles.hint}>
                El enlace vence en poco tiempo y solo sirve para tu cuenta.
              </Text>
            </Card>
          )}

          {!sent ? (
            <View style={styles.backRow}>
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => router.replace('/login')}>
                <Text style={styles.backLink}>Volver a iniciar sesión</Text>
              </Pressable>
            </View>
          ) : null}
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
  card: { gap: spacing.xs },
  sentTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18, marginTop: spacing.xs },
  backRow: { alignItems: 'center', marginTop: spacing.sm },
  backLink: { color: colors.primary, fontWeight: '700', fontSize: 14 },
});
