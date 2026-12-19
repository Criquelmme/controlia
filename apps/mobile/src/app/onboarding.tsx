import { useRouter } from 'expo-router';
import {
  CheckCircle2,
  Circle,
  Lock,
  ScanLine,
  Sparkles,
  Store,
  Users,
} from 'lucide-react-native';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  PASSWORD_MIN_LENGTH,
  hasSpecialChar,
  isPasswordValid,
  passwordIssues,
} from '@controlia/domain';
import { Button, Card, Chip, Field, PasswordField } from '@/components/ui';
import { useCaptcha } from '@/components/turnstile';
import { checkEmailRegistered } from '@/lib/api';
import type { OnboardingData } from '@/lib/onboarding';
import { supabase } from '@/lib/supabase';
import { colors, radius, spacing } from '@/theme';

const REFERRAL_OPTIONS = [
  'Instagram',
  'TikTok',
  'Facebook',
  'Google',
  'Recomendación de un amigo',
  'Feria o evento',
  'Otro',
];

const PREMIUM = [
  {
    icon: Users,
    title: 'Agentes de venta',
    description:
      'Invita a tu equipo, controla quién puede vender y sigue el desempeño de cada agente.',
    bullets: ['Accesos por agente', 'Permisos por rol', 'Seguimiento de ventas'],
  },
  {
    icon: Sparkles,
    title: 'Integración con IA',
    description:
      'Un asistente que responde sobre tu inventario, pedidos y cobros usando tus propios datos.',
    bullets: ['Preguntas en lenguaje natural', 'Resumen de ventas y deudas', 'Solo lectura'],
  },
  {
    icon: ScanLine,
    title: 'Detección con foto',
    description:
      'Toma una foto y completa productos o proveedores automáticamente.',
    bullets: ['Lee etiquetas y códigos', 'Completa la ficha', 'Guarda la imagen en tu teléfono'],
  },
];

const STEP_TITLES = [
  'Crea tu cuenta',
  'Tus datos de contacto',
  'Tu tienda',
  '¿Cómo supiste de Controlia?',
  'Agentes de venta',
  'Integración con IA',
  'Detección de productos',
];

const TOTAL = STEP_TITLES.length;

export default function OnboardingScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { request: requestCaptcha } = useCaptcha();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [emailTaken, setEmailTaken] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [referral, setReferral] = useState('');
  const [referralOther, setReferralOther] = useState('');
  const [blocked, setBlocked] = useState(false);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordValid = isPasswordValid(password);
  const passwordsMatch = password.length > 0 && password === confirm;

  /** Lo que falta para poder avanzar desde el paso indicado. */
  function issuesFor(index: number): string[] {
    if (index === 0) {
      const issues: string[] = [];
      if (!emailValid) issues.push('Correo válido');
      issues.push(...passwordIssues(password));
      if (!confirm) issues.push('Repite la contraseña');
      else if (!passwordsMatch) issues.push('Las contraseñas coinciden');
      return issues;
    }
    if (index === 1) return name.trim() ? [] : ['Nombre completo'];
    if (index === 2) return storeName.trim() ? [] : ['Nombre de la tienda'];
    if (index === 3) {
      if (!referral) return ['Elige cómo nos conociste'];
      if (referral === 'Otro' && !referralOther.trim()) {
        return ['Cuéntanos dónde nos conociste'];
      }
      return [];
    }
    return [];
  }

  // Los pasos premium (4-6) son informativos: no exigen datos.
  const stepIssues = useMemo(
    () => issuesFor(step),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [step, emailValid, password, confirm, name, storeName, referral, referralOther],
  );
  const canContinue = stepIssues.length === 0;

  function goTo(index: number) {
    const target = Math.max(0, Math.min(TOTAL - 1, index));
    pager.current?.scrollTo({ x: target * width, animated: true });
    setStep(target);
    setBlocked(false);
  }

  /** El destino real al que se puede ir, respetando la validación del paso. */
  function allowedStep(requested: number): number {
    if (requested <= step) return Math.max(0, requested);
    if (!canContinue) return step;
    return Math.min(requested, step + 1);
  }

  function onPageSettled(offsetX: number) {
    const requested = Math.round(offsetX / width);
    const target = allowedStep(requested);
    if (target !== requested) {
      pager.current?.scrollTo({ x: target * width, animated: true });
    }
    setBlocked(target !== requested || (target > step && !canContinue));
    setStep(target);
  }

  /** Consulta a la API si el correo ya tiene cuenta. Lanza si no se pudo. */
  async function emailAvailable(): Promise<boolean> {
    setCheckingEmail(true);
    try {
      const exists = await checkEmailRegistered(email.trim());
      setEmailTaken(exists);
      return !exists;
    } finally {
      setCheckingEmail(false);
    }
  }

  function warnEmailTaken() {
    Alert.alert(
      'Ese correo ya tiene cuenta',
      'Inicia sesión con tu contraseña o usa otro correo para registrarte.',
      [
        { text: 'Usar otro correo', style: 'cancel' },
        { text: 'Iniciar sesión', onPress: () => router.replace('/login') },
      ],
    );
  }

  async function next() {
    if (!canContinue) {
      setBlocked(true);
      return;
    }
    if (step === 0) {
      let available = false;
      try {
        available = await emailAvailable();
      } catch (error) {
        Alert.alert(
          'No pudimos comprobar el correo',
          error instanceof Error ? error.message : 'Revisa tu conexión e intenta de nuevo.',
        );
        return;
      }
      if (!available) {
        warnEmailTaken();
        return;
      }
    }
    goTo(step + 1);
  }

  async function submit() {
    if (!supabase) {
      Alert.alert(
        'Falta configurar Supabase',
        'La app no tiene URL ni publishable key de Supabase.',
      );
      return;
    }
    // Todas las vistas con datos deben estar completas antes de crear la cuenta.
    const firstInvalid = [0, 1, 2, 3].find((index) => issuesFor(index).length > 0);
    if (firstInvalid !== undefined) {
      goTo(firstInvalid);
      setBlocked(true);
      return;
    }
    // Repetimos la comprobación por si el correo cambió al volver al paso 1.
    try {
      if (!(await emailAvailable())) {
        goTo(0);
        warnEmailTaken();
        return;
      }
    } catch (error) {
      Alert.alert(
        'No pudimos comprobar el correo',
        error instanceof Error ? error.message : 'Revisa tu conexión e intenta de nuevo.',
      );
      return;
    }
    setBusy(true);
    try {
      const onboarding: OnboardingData = {
        name: name.trim(),
        phone: phone.trim(),
        storeName: storeName.trim(),
        storeAddress: storeAddress.trim(),
        storePhone: storePhone.trim(),
        referral,
        referralOther: referral === 'Otro' ? referralOther.trim() : '',
      };
      const captchaToken = await requestCaptcha();
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { onboarding, needsVerification: true },
          ...(captchaToken ? { captchaToken } : {}),
        },
      });
      if (error) throw error;
      // La confirmación por correo de Supabase está desactivada: `signUp`
      // devuelve sesión y el gate redirige a /verify según `needsVerification`.
      router.replace('/');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Intenta nuevamente.';
      const friendly = /captcha|verificación de seguridad/i.test(message)
        ? 'No pudimos validar la verificación de seguridad. Intenta de nuevo.'
        : /signup|not allowed|disabled|registro/i.test(message)
          ? 'El registro está deshabilitado en este momento. Pide acceso al administrador.'
          : message;
      Alert.alert('No pudimos crear tu cuenta', friendly);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark} />
          <Text style={styles.brand}>Controlia</Text>
          <Text style={styles.stepCount}>
            Paso {step + 1} de {TOTAL}
          </Text>
        </View>
        <View style={styles.dots}>
          {STEP_TITLES.map((title, index) => (
            <View
              key={title}
              style={[styles.dot, index <= step && styles.dotActive]}
            />
          ))}
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onMomentumScrollEnd={(event) =>
            onPageSettled(event.nativeEvent.contentOffset.x)
          }>
          {STEP_TITLES.map((title, index) => (
            <ScrollView
              key={title}
              style={{ width }}
              contentContainerStyle={styles.page}
              keyboardShouldPersistTaps="handled">
              <Text style={styles.stepEyebrow}>PASO {index + 1}</Text>
              <Text style={styles.title}>{title}</Text>

              {index === 0 ? (
                <>
                  <Text style={styles.subtitle}>
                    Con tu cuenta podrás usar Controlia en este teléfono.
                  </Text>
                  <Card style={styles.section}>
                    <Field
                      label="Correo electrónico"
                      value={email}
                      onChangeText={(value) => {
                        setEmail(value);
                        if (emailTaken) setEmailTaken(false);
                      }}
                      keyboardType="email-address"
                      autoComplete="email"
                      placeholder="persona@correo.cl"
                    />
                    {emailTaken ? (
                      <Text style={styles.emailTaken}>
                        Ese correo ya tiene una cuenta. Inicia sesión o usa otro correo.
                      </Text>
                    ) : null}
                    <PasswordField
                      label="Contraseña"
                      value={password}
                      onChangeText={setPassword}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      placeholder={`Mínimo ${PASSWORD_MIN_LENGTH} caracteres y un símbolo`}
                      minLength={PASSWORD_MIN_LENGTH}
                      invalid={password.length > 0 && !passwordValid}
                      returnKeyType="next"
                      onSubmitEditing={() => confirmRef.current?.focus()}
                    />
                    {password.length > 0 ? (
                      <PasswordChecklist
                        lengthOk={password.trim().length >= PASSWORD_MIN_LENGTH}
                        specialOk={hasSpecialChar(password)}
                        matchOk={passwordsMatch}
                      />
                    ) : null}
                    <PasswordField
                      label="Repite la contraseña"
                      value={confirm}
                      onChangeText={setConfirm}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      placeholder="Repite tu contraseña"
                      showCounter={false}
                      invalid={confirm.length > 0 && !passwordsMatch}
                      returnKeyType="done"
                      inputRef={confirmRef}
                    />
                  </Card>
                </>
              ) : null}

              {index === 1 ? (
                <>
                  <Text style={styles.subtitle}>
                    Así sabemos a quién contactar. Solo el nombre es obligatorio.
                  </Text>
                  <Card style={styles.section}>
                    <Field
                      label="Nombre completo"
                      value={name}
                      onChangeText={setName}
                      autoCapitalize="words"
                      placeholder="Camila González"
                    />
                    <Field
                      label="Teléfono"
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                      placeholder="+56 9 1234 5678"
                    />
                  </Card>
                </>
              ) : null}

              {index === 2 ? (
                <>
                  <Text style={styles.subtitle}>
                    Crea tu primera tienda. Puedes agregar sucursales después.
                  </Text>
                  <Card style={styles.section}>
                    <Field
                      label="Nombre de la tienda"
                      value={storeName}
                      onChangeText={setStoreName}
                      autoCapitalize="words"
                      placeholder="Ej. Bazar Luna"
                    />
                    <Field
                      label="Dirección (opcional)"
                      value={storeAddress}
                      onChangeText={setStoreAddress}
                      autoCapitalize="words"
                      placeholder="Calle, número, comuna"
                    />
                    <Field
                      label="Teléfono de la tienda (opcional)"
                      value={storePhone}
                      onChangeText={setStorePhone}
                      keyboardType="phone-pad"
                      placeholder="+56 2 2345 6789"
                    />
                  </Card>
                </>
              ) : null}

              {index === 3 ? (
                <>
                  <Text style={styles.subtitle}>
                    Nos ayuda a mejorar. Elige la opción que más se acerque.
                  </Text>
                  <View style={styles.chips}>
                    {REFERRAL_OPTIONS.map((option) => (
                      <Chip
                        key={option}
                        label={option}
                        active={referral === option}
                        onPress={() => setReferral(option)}
                      />
                    ))}
                  </View>
                  {referral === 'Otro' ? (
                    <Card style={styles.section}>
                      <Field
                        label="Cuéntanos"
                        value={referralOther}
                        onChangeText={setReferralOther}
                        placeholder="¿Dónde nos conociste?"
                      />
                    </Card>
                  ) : null}
                </>
              ) : null}

              {index >= 4 ? (
                <>
                  <Text style={styles.subtitle}>
                    Vista previa de una función con licencia. Puedes activarla
                    más adelante; no es necesaria para crear tu cuenta.
                  </Text>
                  <PremiumSlide feature={PREMIUM[index - 4]} />
                </>
              ) : null}
            </ScrollView>
          ))}
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.footerRow}>
            {step > 0 ? (
              <View style={styles.footerButton}>
                <Button
                  label="Atrás"
                  variant="secondary"
                  disabled={busy || checkingEmail}
                  onPress={() => goTo(step - 1)}
                />
              </View>
            ) : null}
            <View style={styles.footerButton}>
              <Button
                label={
                  step === TOTAL - 1
                    ? busy
                      ? 'Creando cuenta…'
                      : 'Crear mi cuenta'
                    : checkingEmail
                      ? 'Comprobando…'
                      : 'Continuar'
                }
                loading={(busy && step === TOTAL - 1) || checkingEmail}
                disabled={!canContinue || busy || checkingEmail}
                onPress={() => (step === TOTAL - 1 ? void submit() : void next())}
              />
            </View>
          </View>
          <Text style={styles.footerHint}>
            {step === TOTAL - 1
              ? 'Las funciones premium se activan con una licencia.'
              : 'Desliza o usa Continuar.'}
          </Text>
          {!canContinue ? (
            <Text style={[styles.footerMissing, blocked && styles.footerMissingBlocked]}>
              Falta: {stepIssues.join(' · ')}
            </Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function PasswordChecklist({
  lengthOk,
  specialOk,
  matchOk,
}: {
  lengthOk: boolean;
  specialOk: boolean;
  matchOk: boolean;
}) {
  return (
    <View style={styles.checklist}>
      <CheckRow ok={lengthOk} label={`Mínimo ${PASSWORD_MIN_LENGTH} caracteres`} />
      <CheckRow ok={specialOk} label="Al menos un carácter especial (! @ # $ %)" />
      <CheckRow ok={matchOk} label="Las contraseñas coinciden" />
    </View>
  );
}

function CheckRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <View style={styles.checkRow}>
      {ok ? (
        <CheckCircle2 size={14} color={colors.green} />
      ) : (
        <Circle size={14} color={colors.textMuted} />
      )}
      <Text style={[styles.checkText, ok && styles.checkTextOk]}>{label}</Text>
    </View>
  );
}

function PremiumSlide({
  feature,
}: {
  feature: (typeof PREMIUM)[number];
}) {
  const Icon = feature.icon;
  return (
    <View style={styles.premium}>
      <Card style={styles.premiumCard}>
        <View style={styles.premiumHeader}>
          <View style={styles.premiumIcon}>
            <Icon size={26} color={colors.primary} />
          </View>
          <View style={styles.lockBadge}>
            <Lock size={13} color={colors.amber} />
            <Text style={styles.lockText}>Vista previa · Premium</Text>
          </View>
        </View>
        <Text style={styles.premiumTitle}>{feature.title}</Text>
        <Text style={styles.premiumDescription}>{feature.description}</Text>
        <View style={styles.bullets}>
          {feature.bullets.map((bullet) => (
            <View key={bullet} style={styles.bulletRow}>
              <CheckCircle2 size={16} color={colors.green} />
              <Text style={styles.bulletText}>{bullet}</Text>
            </View>
          ))}
        </View>
      </Card>
      <Card style={styles.lockedNote}>
        <Lock size={18} color={colors.amber} />
        <Text style={styles.lockedText}>
          Esta función se activa con una licencia. Podrás habilitarla cuando
          quieras desde Menú → Licencia y cuenta.
        </Text>
      </Card>
      <View style={styles.storeHint}>
        <Store size={16} color={colors.textMuted} />
        <Text style={styles.storeHintText}>
          Mientras tanto, puedes usar inventario, pedidos y clientes sin costo.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.primary,
  },
  brand: { fontSize: 16, fontWeight: '800', color: colors.primary, letterSpacing: 0.2, flex: 1 },
  stepCount: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  dots: { flexDirection: 'row', gap: 6 },
  dot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  dotActive: { backgroundColor: colors.primary },
  page: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  stepEyebrow: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.6,
    marginTop: -6,
  },
  subtitle: { fontSize: 15, color: colors.textMuted, lineHeight: 22, marginTop: -6 },
  emailTaken: { fontSize: 12, color: colors.red, marginTop: -spacing.xs },
  section: { gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  premium: { gap: spacing.md },
  premiumCard: { gap: spacing.sm },
  premiumHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  premiumIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.amberSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  lockText: { color: '#93370D', fontSize: 12, fontWeight: '800' },
  premiumTitle: { fontSize: 22, fontWeight: '800', color: colors.text },
  premiumDescription: { fontSize: 14, color: colors.textMuted, lineHeight: 21 },
  bullets: { gap: 8, marginTop: spacing.xs },
  bulletRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bulletText: { fontSize: 14, color: colors.text },
  lockedNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.amberSoft,
    borderColor: colors.amber,
  },
  lockedText: { flex: 1, fontSize: 13, color: '#93370D', lineHeight: 19 },
  storeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  storeHintText: { flex: 1, fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
    gap: 4,
  },
  footerRow: { flexDirection: 'row', gap: spacing.sm },
  footerButton: { flex: 1 },
  footerHint: { fontSize: 11, color: colors.textMuted, textAlign: 'center' },
  footerMissing: { fontSize: 11, color: colors.textMuted, textAlign: 'center' },
  footerMissingBlocked: { color: colors.red, fontWeight: '700' },
  checklist: { gap: 4, marginTop: -spacing.xs, marginBottom: spacing.xs },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkText: { fontSize: 12, color: colors.textMuted, flex: 1 },
  checkTextOk: { color: colors.green },
});
