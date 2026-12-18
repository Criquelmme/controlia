import { missing, today, type Order } from '@controlia/domain';
import { LinearGradient } from 'expo-linear-gradient';
import { Copy, Eye, EyeOff } from 'lucide-react-native';
import {
  forwardRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Clipboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { colors, gradient, radius, shadow, spacing } from '@/theme';

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.sectionTitle}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
}) {
  const isDisabled = disabled || loading;
  const filled = variant === 'primary' || variant === 'danger';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'ghost' && styles.buttonGhost,
        (pressed || isDisabled) && { opacity: 0.65 },
      ]}>
      {filled ? (
        <>
          <LinearGradient
            colors={variant === 'danger' ? ['#F87171', '#DC2626'] : gradient.primary}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={[styles.buttonLabel, styles.buttonLabelPrimary]}>{label}</Text>
          )}
        </>
      ) : loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Text style={[styles.buttonLabel, styles.buttonLabelSecondary]}>{label}</Text>
      )}
    </Pressable>
  );
}

export const Field = forwardRef<
  ComponentRef<typeof TextInput>,
  TextInputProps & { label: string; hint?: string; inputStyle?: object }
>(function Field({ label, hint, inputStyle, ...props }, ref) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, inputStyle]}
        autoCapitalize="none"
        {...props}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
});

/**
 * Campo de contraseña con botón accesible de mostrar/ocultar, soporte de foco
 * encadenado (`returnKeyType`/`onSubmitEditing`) y, opcionalmente, un indicador
 * visual de longitud mínima.
 */
export function PasswordField({
  label,
  value,
  onChangeText,
  placeholder,
  autoComplete = 'password',
  textContentType = 'password',
  hint,
  minLength,
  maxLength,
  invalid = false,
  showCounter = true,
  returnKeyType,
  onSubmitEditing,
  inputRef,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  hint?: string;
  minLength?: number;
  maxLength?: number;
  /** Pinta el borde en rojo cuando el valor no cumple la regla. */
  invalid?: boolean;
  /** El contador `n/8` solo tiene sentido en el campo principal. */
  showCounter?: boolean;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const [visible, setVisible] = useState(false);
  const meetsMin = minLength ? value.length >= minLength : true;
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View>
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          autoComplete={autoComplete}
          textContentType={textContentType}
          autoCapitalize="none"
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, styles.passwordInput, invalid && styles.inputInvalid]}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
        />
        <Pressable
          onPress={() => setVisible((current) => !current)}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          hitSlop={8}
          style={styles.eye}>
          {visible ? (
            <EyeOff size={18} color={colors.textMuted} />
          ) : (
            <Eye size={18} color={colors.textMuted} />
          )}
        </Pressable>
      </View>
      {minLength && showCounter ? (
        <Text
          style={[styles.hint, { color: meetsMin ? colors.green : colors.textMuted }]}>
          {value.length}/{minLength} caracteres{meetsMin ? ' · listo' : ''}
        </Text>
      ) : null}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export type BadgeTone = 'neutral' | 'green' | 'amber' | 'red' | 'blue';

export function Badge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const palette = {
    neutral: { background: colors.surfaceMuted, color: colors.textMuted },
    green: { background: colors.greenSoft, color: colors.green },
    amber: { background: colors.amberSoft, color: colors.amber },
    red: { background: colors.redSoft, color: colors.red },
    blue: { background: colors.primarySoft, color: colors.primary },
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.background }]}>
      <Text style={[styles.badgeLabel, { color: palette.color }]}>{label}</Text>
    </View>
  );
}

/**
 * Etiqueta unificada del estado de un pedido. Nunca expone valores crudos en
 * inglés (`delivered`, `cancelled`, …) en la UI.
 */
export function orderStatusInfo(order: Order): { label: string; tone: BadgeTone } {
  if (order.status === 'cancelled') return { label: 'Cancelado', tone: 'neutral' };
  if (order.status === 'delivered') return { label: 'Entregado', tone: 'green' };
  const missingUnits = missing(order);
  if (missingUnits > 0) return { label: `Faltan ${missingUnits}`, tone: 'amber' };
  return { label: 'Listo para entregar', tone: 'blue' };
}

/**
 * Estado de pago unificado para pedidos no cancelados: Pagado, Vencido o Por
 * cobrar. Devuelve `null` para pedidos cancelados (no aplica pago).
 */
export function paymentStatusInfo(
  order: Order,
): { label: string; tone: BadgeTone } | null {
  if (order.status === 'cancelled') return null;
  if (order.paidAt) return { label: 'Pagado', tone: 'green' };
  if (order.dueDate < today()) return { label: 'Vencido', tone: 'red' };
  return { label: 'Por cobrar', tone: 'amber' };
}

export function Metric({
  label,
  value,
  note,
  tone = 'neutral',
  icon,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: 'neutral' | 'green' | 'amber' | 'red';
  icon?: ReactNode;
}) {
  const toneColor = {
    neutral: colors.text,
    green: colors.green,
    amber: colors.amber,
    red: colors.red,
  }[tone];
  const toneSoft = {
    neutral: colors.surfaceMuted,
    green: colors.greenSoft,
    amber: colors.amberSoft,
    red: colors.redSoft,
  }[tone];
  return (
    <Card style={styles.metric}>
      {icon ? (
        <View style={[styles.metricIcon, { backgroundColor: toneSoft }]}>{icon}</View>
      ) : null}
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, { color: toneColor }]}>{value}</Text>
      {note ? <Text style={styles.metricNote}>{note}</Text> : null}
    </Card>
  );
}

/** Filas de total para listas y tablas con montos de dinero. */
export function ListTotal({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <Card style={styles.listTotal}>
      <View style={{ flex: 1 }}>
        <Text style={styles.listTotalLabel}>{label}</Text>
        {note ? <Text style={styles.listTotalNote}>{note}</Text> : null}
      </View>
      <Text style={styles.listTotalValue}>{value}</Text>
    </Card>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <Card style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
      {action}
    </Card>
  );
}

export function Chip({
  label,
  active = false,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="button"
          accessibilityState={{ selected: value === option.value }}
          onPress={() => onChange(option.value)}
          style={[
            styles.segment,
            value === option.value && styles.segmentActive,
          ]}>
          <Text
            style={[
              styles.segmentLabel,
              value === option.value && styles.segmentLabelActive,
            ]}>
            {option.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function OfflineBanner({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <View style={styles.offline}>
      <Text style={styles.offlineText}>
        Sin conexión. Estás viendo los últimos datos guardados.
      </Text>
    </View>
  );
}

/**
 * Estado compartido de "cuenta sin teléfono". Explica el motivo, permite copiar
 * el correo o el identificador de cuenta para agilizar la gestión con soporte y
 * ofrece cerrar sesión de forma segura.
 */
export function MissingPhoneState({
  title = 'Falta tu teléfono',
  subtitle,
  email,
  accountId,
  onSignOut,
}: {
  title?: string;
  subtitle: string;
  email?: string;
  accountId?: string;
  onSignOut: () => void;
}) {
  function copy(label: string, value?: string) {
    if (!value) return;
    Clipboard.setString(value);
    Alert.alert('Copiado', `${label} copiado al portapapeles.`);
  }

  return (
    <>
      <SectionTitle title={title} subtitle={subtitle} />
      <Card style={styles.missingCard}>
        <Text style={styles.missingText}>
          Tu cuenta no tiene un teléfono guardado. Contacta a soporte con estos
          datos para actualizarlo y vuelve a iniciar sesión cuando esté listo.
        </Text>
        {email ? (
          <View style={styles.missingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.missingLabel}>Correo</Text>
              <Text style={styles.missingValue} numberOfLines={1}>
                {email}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copiar correo"
              hitSlop={8}
              onPress={() => copy('Correo', email)}>
              <Copy size={17} color={colors.primary} />
            </Pressable>
          </View>
        ) : null}
        {accountId ? (
          <View style={styles.missingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.missingLabel}>Identificador de cuenta</Text>
              <Text style={styles.missingValue} numberOfLines={1}>
                {accountId}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copiar identificador de cuenta"
              hitSlop={8}
              onPress={() => copy('Identificador de cuenta', accountId)}>
              <Copy size={17} color={colors.primary} />
            </Pressable>
          </View>
        ) : null}
        <Button label="Cerrar sesión" variant="secondary" onPress={onSignOut} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow,
  },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.3,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
    marginTop: 4,
    lineHeight: 20,
  },
  button: {
    minHeight: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    overflow: 'hidden',
  },
  buttonSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonGhost: { backgroundColor: 'transparent' },
  buttonLabel: { fontSize: 15, fontWeight: '600' },
  buttonLabelPrimary: { color: colors.white },
  buttonLabelSecondary: { color: colors.text },
  field: { gap: 6, marginBottom: spacing.md },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.text },
  input: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.text,
  },
  passwordInput: { paddingRight: 44 },
  inputInvalid: { borderColor: colors.red },
  eye: {
    position: 'absolute',
    right: spacing.md,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  hint: { fontSize: 12, color: colors.textMuted },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeLabel: { fontSize: 12, fontWeight: '600' },
  metric: { flex: 1, minWidth: 150, gap: 4 },
  metricIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  metricLabel: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  metricValue: { fontSize: 26, fontWeight: '700', letterSpacing: -0.5 },
  metricNote: { fontSize: 12, color: colors.textMuted },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  emptyText: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  chip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  chipLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  chipLabelActive: { color: colors.primaryDark },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    borderRadius: radius.sm,
    paddingVertical: 8,
    alignItems: 'center',
  },
  segmentActive: { backgroundColor: colors.primary },
  segmentLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  segmentLabelActive: { color: colors.white },
  offline: {
    backgroundColor: colors.amberSoft,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  offlineText: { color: colors.amber, fontSize: 13, textAlign: 'center' },
  missingCard: { gap: spacing.md },
  missingText: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  missingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  missingLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  missingValue: { fontSize: 15, fontWeight: '600', color: colors.text },
  listTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryDark,
  },
  listTotalLabel: { fontSize: 13, fontWeight: '700', color: colors.text },
  listTotalNote: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  listTotalValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: -0.4,
  },
});
