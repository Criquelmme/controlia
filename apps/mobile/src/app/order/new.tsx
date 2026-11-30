import {
  reserved,
  today,
  variantLabel,
  type Shop,
} from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { ChevronLeft, Minus, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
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
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  Field,
  SectionTitle,
  Segmented,
} from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

type PaymentMode = 'now' | 'later';
type Method = 'cash' | 'transfer';

function inAWeek() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return date.toISOString().slice(0, 10);
}

export default function NewOrderScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [clientId, setClientId] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('now');
  const [method, setMethod] = useState<Method>('cash');
  const [dueDate, setDueDate] = useState(inAWeek());
  const [notes, setNotes] = useState('');

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop: Shop | undefined = query.data?.shop;
  const clients = (shop?.clients ?? []).filter((client) => client.id);
  const variants = (shop?.variants ?? []).filter(
    (variant) => variant.active !== false,
  );

  const lines = useMemo(
    () =>
      Object.entries(cart)
        .filter(([, quantity]) => quantity > 0)
        .map(([variantId, quantity]) => {
          const variant = variants.find((item) => item.id === variantId)!;
          return { variant, quantity };
        }),
    [cart, variants],
  );
  const total = lines.reduce(
    (sum, line) => sum + line.variant.price * line.quantity,
    0,
  );

  function change(variantId: string, delta: number) {
    setCart((current) => {
      const next = Math.max(0, (current[variantId] ?? 0) + delta);
      return { ...current, [variantId]: next };
    });
  }

  const save = useMutation({
    mutationFn: () => {
      if (!clientId) throw new Error('Selecciona un cliente.');
      if (!lines.length) throw new Error('Agrega al menos un producto.');
      if (paymentMode === 'later' && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
        throw new Error('Ingresa una fecha válida (AAAA-MM-DD).');
      }
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'order.create',
        payload: {
          clientId,
          lines: lines.map((line) => ({
            variantId: line.variant.id,
            quantity: line.quantity,
          })),
          paymentMode,
          method,
          dueDate: paymentMode === 'later' ? dueDate : today(),
          notes,
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      const created = [...data.shop.orders].sort((a, b) => b.number - a.number)[0];
      router.replace(created ? `/order/${created.id}` : '/orders');
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos crear el pedido',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  if (!clients.length || !variants.length) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Pressable style={styles.back} onPress={() => router.back()}>
              <ChevronLeft size={18} color={colors.primary} />
              <Text style={styles.backText}>Volver</Text>
            </Pressable>
            <Text style={styles.heading}>Nuevo pedido</Text>
          </View>
          <EmptyState
            title="Prepara tu primera venta"
            text="Necesitas al menos un cliente y un producto con stock."
            action={
              <View style={styles.emptyActions}>
                {!clients.length ? (
                  <Button
                    label="Agregar cliente"
                    onPress={() => router.push('/client/edit')}
                  />
                ) : null}
                {!variants.length ? (
                  <Button
                    label="Agregar producto"
                    variant="secondary"
                    onPress={() => router.push('/product/edit')}
                  />
                ) : null}
              </View>
            }
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding">
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable style={styles.back} onPress={() => router.back()}>
              <ChevronLeft size={18} color={colors.primary} />
              <Text style={styles.backText}>Volver</Text>
            </Pressable>
            <Text style={styles.heading}>Nuevo pedido</Text>
          </View>

          <Card style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Cliente</Text>
              <Pressable
                style={styles.newClient}
                onPress={() => router.push('/client/edit')}
                accessibilityRole="button">
                <Plus size={15} color={colors.primary} />
                <Text style={styles.newClientText}>Nuevo cliente</Text>
              </Pressable>
            </View>
            <View style={styles.chips}>
              {clients.map((client) => (
                <Chip
                  key={client.id}
                  label={client.name}
                  active={clientId === client.id}
                  onPress={() => setClientId(client.id)}
                />
              ))}
            </View>
          </Card>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Productos</Text>
            {variants.map((variant) => {
              const available = variant.stock - reserved(shop!, variant.id);
              const quantity = cart[variant.id] ?? 0;
              return (
                <View key={variant.id} style={styles.productRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.productName}>{variant.name}</Text>
                    <Text style={styles.meta}>{variantLabel(variant)}</Text>
                    <Text style={styles.meta}>
                      {money(variant.price)} · {available} disponibles
                    </Text>
                    {quantity > available ? (
                      <Badge
                        label={`${quantity - available} quedarán faltantes`}
                        tone="amber"
                      />
                    ) : null}
                  </View>
                  <View style={styles.stepper}>
                    <Pressable
                      style={styles.stepButton}
                      onPress={() => change(variant.id, -1)}>
                      <Minus size={15} color={colors.text} />
                    </Pressable>
                    <Text style={styles.quantity}>{quantity}</Text>
                    <Pressable
                      style={styles.stepButton}
                      onPress={() => change(variant.id, 1)}>
                      <Plus size={15} color={colors.text} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </Card>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Pago</Text>
            <Segmented
              value={paymentMode}
              onChange={setPaymentMode}
              options={[
                { value: 'now', label: 'Paga ahora' },
                { value: 'later', label: 'Paga después' },
              ]}
            />
            <Text style={styles.smallLabel}>Método</Text>
            <View style={styles.chips}>
              <Chip
                label="Efectivo"
                active={method === 'cash'}
                onPress={() => setMethod('cash')}
              />
              <Chip
                label="Transferencia"
                active={method === 'transfer'}
                onPress={() => setMethod('transfer')}
              />
            </View>
            {paymentMode === 'later' ? (
              <Field
                label="Fecha de compromiso"
                value={dueDate}
                onChangeText={setDueDate}
                placeholder="AAAA-MM-DD"
                keyboardType="numbers-and-punctuation"
              />
            ) : null}
            <Field
              label="Notas"
              value={notes}
              onChangeText={setNotes}
              multiline
              inputStyle={styles.multiline}
            />
          </Card>

          <Card style={styles.totalCard}>
            <Text style={styles.totalLabel}>Total del pedido</Text>
            <Text style={styles.totalValue}>{money(total)}</Text>
          </Card>

          <Button
            label={save.isPending ? 'Creando…' : 'Crear pedido'}
            loading={save.isPending}
            disabled={!clientId || !lines.length}
            onPress={() => save.mutate()}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  header: { gap: spacing.xs },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  heading: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.6,
  },
  section: { gap: spacing.sm },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  newClient: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  newClientText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  productName: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepButton: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantity: { minWidth: 22, textAlign: 'center', fontWeight: '700', color: colors.text },
  smallLabel: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  multiline: { minHeight: 70, textAlignVertical: 'top', paddingTop: 12 },
  totalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: { fontSize: 15, fontWeight: '600', color: colors.text },
  totalValue: { fontSize: 24, fontWeight: '800', color: colors.text },
  emptyActions: { gap: spacing.sm, width: '100%' },
});
