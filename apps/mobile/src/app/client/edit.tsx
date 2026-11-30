import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronLeft, ChevronUp, UserRound } from 'lucide-react-native';
import { useEffect, useState } from 'react';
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
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, spacing } from '@/theme';

type Form = {
  name: string;
  phone: string;
  email: string;
  address: string;
  taxId: string;
  notes: string;
};

const emptyForm: Form = {
  name: '',
  phone: '',
  email: '',
  address: '',
  taxId: '',
  notes: '',
};

function hasExtraData(form: Form): boolean {
  return Boolean(
    form.email.trim() ||
      form.address.trim() ||
      form.taxId.trim() ||
      form.notes.trim(),
  );
}

export default function ClientEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [form, setForm] = useState<Form>(emptyForm);
  const [expanded, setExpanded] = useState(false);

  const shopQuery = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const existing = shopQuery.data?.shop.clients.find((client) => client.id === id);

  useEffect(() => {
    if (!existing) return;
    const next: Form = {
      name: existing.name,
      phone: existing.phone,
      email: existing.email ?? '',
      address: existing.address ?? '',
      taxId: existing.taxId ?? '',
      notes: existing.notes,
    };
    setForm(next);
    setExpanded(hasExtraData(next));
  }, [existing?.id]);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const save = useMutation({
    mutationFn: ({ again }: { again: boolean }) => {
      if (!form.name.trim()) throw new Error('Ingresa el nombre del cliente.');
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'client.save',
        payload: {
          ...(existing ? { clientId: existing.id } : {}),
          ...form,
        },
      }).then((data) => ({ data, again }));
    },
    onSuccess: ({ data, again }) => {
      queryClient.setQueryData(['shop', session?.user.id], data as ShopResponse);
      if (again) {
        // Flujo rápido: deja la pantalla lista para el siguiente cliente.
        setForm(emptyForm);
        setExpanded(false);
        Alert.alert('Cliente guardado', 'Puedes agregar otro sin salir.');
        return;
      }
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  const canSave = form.name.trim().length > 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable style={styles.back} onPress={() => router.back()}>
              <ChevronLeft size={18} color={colors.primary} />
              <Text style={styles.backText}>Clientes</Text>
            </Pressable>
            <Text style={styles.heading}>
              {existing ? 'Editar cliente' : 'Nuevo cliente'}
            </Text>
            <Text style={styles.subtitle}>
              {existing
                ? 'Actualiza los datos de contacto.'
                : 'Solo necesitas el nombre. El resto es opcional.'}
            </Text>
          </View>

          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              <UserRound size={26} color={colors.primary} />
            </View>
          </View>

          <Card style={styles.section}>
            <Field
              label="Nombre *"
              value={form.name}
              onChangeText={(value) => set('name', value)}
              placeholder="Ej. Camila González"
              autoCapitalize="words"
              autoFocus={!existing}
              returnKeyType="next"
            />
            <Field
              label="Teléfono"
              value={form.phone}
              onChangeText={(value) => set('phone', value)}
              keyboardType="phone-pad"
              placeholder="+56 9 1234 5678"
              hint="Sirve para contactarlo por pedidos y cobros."
              returnKeyType="done"
            />
          </Card>

          <Pressable
            style={styles.toggle}
            onPress={() => setExpanded((current) => !current)}
            accessibilityRole="button">
            <Text style={styles.toggleText}>
              {expanded ? 'Ocultar datos opcionales' : 'Agregar más datos (opcional)'}
            </Text>
            {expanded ? (
              <ChevronUp size={18} color={colors.primary} />
            ) : (
              <ChevronDown size={18} color={colors.primary} />
            )}
          </Pressable>

          {expanded ? (
            <Card style={styles.section}>
              <Field
                label="Correo"
                value={form.email}
                onChangeText={(value) => set('email', value)}
                keyboardType="email-address"
                placeholder="cliente@correo.cl"
              />
              <Field
                label="Dirección"
                value={form.address}
                onChangeText={(value) => set('address', value)}
                autoCapitalize="words"
                placeholder="Calle, número, comuna"
              />
              <Field
                label="RUT"
                value={form.taxId}
                onChangeText={(value) => set('taxId', value)}
                placeholder="12.345.678-9"
              />
              <Field
                label="Observaciones"
                value={form.notes}
                onChangeText={(value) => set('notes', value)}
                multiline
                inputStyle={styles.multiline}
                placeholder="Preferencias, tallas, referencias…"
              />
            </Card>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar cliente'}
            loading={save.isPending}
            disabled={!canSave}
            onPress={() => save.mutate({ again: false })}
          />
          {!existing ? (
            <Button
              label="Guardar y crear otro"
              variant="secondary"
              disabled={!canSave || save.isPending}
              onPress={() => save.mutate({ again: true })}
            />
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  header: { gap: 2 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  heading: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.6,
  },
  subtitle: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  avatarWrap: { alignItems: 'center', paddingVertical: spacing.xs },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { gap: 2 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  toggleText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  multiline: { minHeight: 84, textAlignVertical: 'top', paddingTop: 12 },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
});
