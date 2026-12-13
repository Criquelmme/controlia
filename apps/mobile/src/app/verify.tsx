import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Field, SectionTitle } from '@/components/ui';
import { useCaptcha } from '@/components/turnstile';
import {
  ApiError,
  checkVerification,
  startVerification,
  type VerificationChannel,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, spacing } from '@/theme';

const COOLDOWN_SECONDS = 30;

/**
 * Verificación obligatoria después del registro.
 *
 * El usuario elige cómo recibir el código: por correo (Resend) o por WhatsApp.
 * El código se envía siempre al dato registrado en la cuenta (el correo de la
 * cuenta o el teléfono del onboarding), nunca a un dato que elija acá.
 */
export default function VerifyScreen() {
  const router = useRouter();
  const { session, signOut, markVerified, verificationChannel } = useAuth();
  const { request: requestCaptcha } = useCaptcha();
  const token = session?.access_token ?? '';

  const metadata = (session?.user.user_metadata ?? {}) as Record<string, unknown>;
  const onboarding = (metadata.onboarding ?? {}) as { phone?: string };
  const metaPhone = typeof metadata.phone === 'string' ? metadata.phone : '';
  const registered = (onboarding.phone ?? metaPhone).replace(/\D/g, '');
  const hasPhone = registered.length >= 8 && registered.length <= 15;
  const email = session?.user.email ?? '';

  const [channel, setChannel] = useState<VerificationChannel | null>(
    verificationChannel,
  );
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (verificationChannel) setChannel(verificationChannel);
  }, [verificationChannel]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function choose(next: VerificationChannel) {
    if (next === 'whatsapp' && !hasPhone) {
      Alert.alert(
        'No tienes un número registrado',
        'Usa la verificación por correo o contacta a soporte para actualizar tu teléfono.',
      );
      return;
    }
    setChannel(next);
    // Guarda la elección para que, si la app se reinicia a mitad del paso, se
    // mantenga el canal. Si falla no bloquea el flujo.
    if (supabase) {
      void supabase.auth
        .updateUser({ data: { verificationChannel: next } })
        .catch(() => undefined);
    }
    await send(next);
  }

  async function send(target?: VerificationChannel) {
    const active = target ?? channel;
    if (!active) return;
    setSending(true);
    try {
      const captchaToken = await requestCaptcha();
      await startVerification(token, active, captchaToken);
      setCooldown(COOLDOWN_SECONDS);
      Alert.alert(
        'Código enviado',
        active === 'email'
          ? 'Revisa tu correo. Vence en 10 minutos.'
          : 'Revisa tu WhatsApp. Vence en 10 minutos.',
      );
    } catch (error) {
      Alert.alert(
        'No pudimos enviar el código',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
    } finally {
      setSending(false);
    }
  }

  async function verify() {
    if (!channel) return;
    if (!/^\d{6}$/.test(code.trim())) {
      Alert.alert('Código incompleto', 'Ingresa los 6 dígitos del mensaje.');
      return;
    }
    setChecking(true);
    try {
      await checkVerification(token, channel, code.trim());
      await markVerified();
      router.replace('/');
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) setCooldown(COOLDOWN_SECONDS);
      Alert.alert(
        'No pudimos verificar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
    } finally {
      setChecking(false);
    }
  }

  if (!channel) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          <SectionTitle
            title="Verifica tu cuenta"
            subtitle="Elige cómo quieres recibir tu código de verificación."
          />

          <Card style={styles.card}>
            <Button
              label="Recibir por correo"
              loading={sending && channel === 'email'}
              disabled={sending}
              onPress={() => void choose('email')}
            />
            <Text style={styles.hint}>
              Te enviaremos un código a {email || 'tu correo'}.
            </Text>

            <View style={styles.divider} />

            <Button
              label="Recibir por WhatsApp"
              variant="secondary"
              loading={sending && channel === 'whatsapp'}
              disabled={sending}
              onPress={() => void choose('whatsapp')}
            />
            <Text style={styles.hint}>
              {hasPhone
                ? `Te enviaremos un código a +${registered}.`
                : 'Necesitas un número registrado para usar WhatsApp.'}
            </Text>
          </Card>

          <View style={styles.actions}>
            <Button label="Cerrar sesión" variant="ghost" onPress={() => void signOut()} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const isEmail = channel === 'email';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <SectionTitle
            title={isEmail ? 'Verifica tu correo' : 'Verifica tu WhatsApp'}
            subtitle={`Enviamos un código a ${
              isEmail ? email : `+${registered}`
            }.`}
          />

          <Card style={styles.card}>
            <Text style={styles.destination}>
              {isEmail ? email : `+${registered}`}
            </Text>
            <Text style={styles.hint}>
              Por seguridad, el código solo se envía a este {isEmail ? 'correo' : 'número'}.
            </Text>

            <Field
              label="Código de 6 dígitos"
              value={code}
              onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              placeholder="123456"
              autoFocus
            />
            <Button
              label={checking ? 'Verificando…' : 'Verificar'}
              loading={checking}
              disabled={sending}
              onPress={() => void verify()}
            />
            <Button
              label={
                cooldown > 0
                  ? `Reenviar en ${cooldown}s`
                  : sending
                    ? 'Enviando…'
                    : 'Reenviar código'
              }
              variant="ghost"
              disabled={cooldown > 0 || sending}
              onPress={() => void send()}
            />

            {cooldown > 0 ? (
              <View style={styles.cooldown}>
                <View style={styles.cooldownTrack}>
                  <View
                    style={[
                      styles.cooldownFill,
                      { width: `${(cooldown / COOLDOWN_SECONDS) * 100}%` },
                    ]}
                  />
                </View>
                <Text style={styles.hint}>Podrás reenviar en {cooldown}s.</Text>
              </View>
            ) : sending ? (
              <Text style={styles.hint}>Enviando código…</Text>
            ) : null}

            <Text style={styles.hint}>
              El código vence en 10 minutos. Si fallas 3 veces, deberás esperar 30
              segundos antes de volver a intentar.
            </Text>
          </Card>

          <View style={styles.actions}>
            <Button
              label="Usar otro método"
              variant="ghost"
              onPress={() => setChannel(null)}
            />
            <Button
              label="Cerrar sesión"
              variant="ghost"
              onPress={() => void signOut()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { gap: 2 },
  destination: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18, marginTop: spacing.sm },
  actions: { marginTop: spacing.sm, gap: spacing.xs },
  cooldown: { gap: 4, marginTop: spacing.sm },
  cooldownTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  cooldownFill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
});
