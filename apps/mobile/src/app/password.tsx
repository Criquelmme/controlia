import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PASSWORD_MIN_LENGTH, isPasswordValid } from '@controlia/domain';
import {
  Button,
  Card,
  Field,
  MissingPhoneState,
  PasswordField,
  SectionTitle,
} from '@/components/ui';
import { useCaptcha } from '@/components/turnstile';
import {
  ApiError,
  checkVerification,
  getVerificationPhone,
  startVerification,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, spacing } from '@/theme';

const COOLDOWN_SECONDS = 30;

/**
 * Cambio de contraseña con verificación por WhatsApp obligatoria.
 *
 * El código se envía siempre al teléfono registrado en la cuenta, aunque la
 * cuenta ya esté verificada.
 */
export default function PasswordScreen() {
  const router = useRouter();
  const { session, signOut } = useAuth();
  const { request: requestCaptcha } = useCaptcha();
  const token = session?.access_token ?? '';

  const metadata = (session?.user.user_metadata ?? {}) as Record<string, unknown>;
  const onboarding = (metadata.onboarding ?? {}) as { phone?: string };
  const registered =
    typeof onboarding.phone === 'string' ? onboarding.phone.replace(/\D/g, '') : '';

  const [phone, setPhone] = useState(registered);
  const [missing, setMissing] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [step, setStep] = useState<'code' | 'password'>('code');
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const started = useRef(false);
  const repeatRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      let target = registered;
      if (!target) {
        try {
          const result = await getVerificationPhone(token);
          target = result.phone?.replace(/\D/g, '') ?? '';
        } catch {
          target = '';
        }
      }
      if (!active) return;
      if (!target) {
        setMissing(true);
        return;
      }
      setPhone(target);
      if (!started.current) {
        started.current = true;
        void send();
      }
    })();
    return () => {
      active = false;
    };
    // Solo al montar: el autoenvío no debe repetirse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function send() {
    setSending(true);
    try {
      const captchaToken = await requestCaptcha();
      await startVerification(token, 'whatsapp', captchaToken);
      setCooldown(COOLDOWN_SECONDS);
      Alert.alert('Código enviado', 'Revisa tu WhatsApp. Vence en 10 minutos.');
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
    if (!/^\d{6}$/.test(code.trim())) {
      Alert.alert('Código incompleto', 'Ingresa los 6 dígitos.');
      return;
    }
    setChecking(true);
    try {
      await checkVerification(token, 'whatsapp', code.trim());
      setStep('password');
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
      Alert.alert('Contraseña actualizada', 'Usa la nueva contraseña la próxima vez.');
      router.back();
    } catch (error) {
      Alert.alert(
        'No pudimos cambiar la contraseña',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (missing) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          <MissingPhoneState
            subtitle="Necesitamos el número registrado para enviarte el código de verificación."
            email={session?.user.email}
            accountId={session?.user.id}
            onSignOut={() => void signOut()}
          />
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
            title="Cambiar contraseña"
            subtitle="Primero confirmamos tu teléfono con un código de WhatsApp."
          />

          <Card style={styles.card}>
            {step === 'code' ? (
              <>
                <Text style={styles.phone}>{phone ? `+${phone}` : 'Cargando…'}</Text>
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
              </>
            ) : (
              <>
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
              </>
            )}

            <Text style={styles.hint}>
              El código se envía siempre al número con el que te registraste.
            </Text>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { gap: 2 },
  phone: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18, marginTop: spacing.sm },
  cooldown: { gap: 4, marginTop: spacing.sm },
  cooldownTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  cooldownFill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
});
