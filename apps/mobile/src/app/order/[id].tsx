import {
  isDirectSale,
  lineAttributes,
  outstanding,
  refunded,
  returned,
  type Command,
} from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, ChevronLeft, Truck, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  orderStatusInfo,
  paymentStatusInfo,
  Segmented,
} from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, money } from '@/lib/format';
import { colors, spacing } from '@/theme';

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';

  const [payOpen, setPayOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<'cash' | 'transfer'>('cash');
  const [payReference, setPayReference] = useState('');

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop = query.data?.shop;
  const order = shop?.orders.find((item) => item.id === id);
  const client = shop?.clients.find((item) => item.id === order?.clientId);

  const action = useMutation({
    mutationFn: (command: Command) => sendCommand(token, command),
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      Alert.alert('Listo', 'El pedido quedó actualizado.');
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos actualizar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  const payMutation = useMutation({
    mutationFn: (command: Command) => sendCommand(token, command),
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      setPayOpen(false);
      setPayReference('');
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos registrar el pago',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  if (!order) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <Pressable style={styles.back} onPress={() => router.back()}>
            <ChevronLeft size={18} color={colors.primary} />
            <Text style={styles.backText}>Volver</Text>
          </Pressable>
          <EmptyState
            title="Pedido no encontrado"
            text="Actualiza la lista e intenta nuevamente."
          />
        </View>
      </SafeAreaView>
    );
  }

  const status = orderStatusInfo(order);
  const payment = paymentStatusInfo(order);
  const directSale = isDirectSale(order);
  const pending = order.status === 'pending';
  const canPay = !order.paidAt && order.status !== 'cancelled';
  const canRefund =
    Boolean(order.paidAt) &&
    order.status !== 'cancelled' &&
    order.lines.some(
      (line) => (line.delivered ?? 0) - returned(order, line.variantId) > 0,
    );

  function submitPayment() {
    payMutation.mutate({
      id: Crypto.randomUUID(),
      kind: 'payment.record',
      payload: {
        orderId: order!.id,
        method: payMethod,
        reference: payReference.trim(),
      },
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>{directSale ? 'Volver' : 'Pedidos'}</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.eyebrow}>
            {directSale ? 'VENTA' : 'PEDIDO'} #{String(order.number).padStart(4, '0')}
          </Text>
          <Text style={styles.heading}>
            {directSale ? 'Venta directa' : (client?.name ?? 'Cliente')}
          </Text>
          <Text style={styles.meta}>
            {directSale
              ? `Registrada el ${formatDate(order.paidAt ?? order.createdAt)}`
              : `Creado el ${formatDate(order.createdAt)} · Vence ${formatDate(order.dueDate)}`}
          </Text>
        </View>

        <View style={styles.badges}>
          <Badge label={status.label} tone={status.tone} />
          {payment ? <Badge label={payment.label} tone={payment.tone} /> : null}
        </View>

        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Productos</Text>
          {order.lines.map((line) => (
            <View key={line.variantId} style={styles.line}>
              <View style={{ flex: 1 }}>
                <Text style={styles.lineName}>{line.name}</Text>
                <Text style={styles.meta}>
                  {lineAttributes(line)
                    .map((attribute) => attribute.value)
                    .join(' / ')}
                </Text>
                <Text style={styles.meta}>
                  {line.delivered ?? 0} entregadas · {line.quantity} solicitadas ·{' '}
                  {line.reserved} reservadas
                </Text>
                {pending &&
                line.quantity -
                  (line.delivered ?? 0) -
                  line.reserved -
                  outstanding(shop!, order.id, line.variantId) >
                  0 ? (
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/supply/new',
                        params: {
                          orderId: order.id,
                          variantId: line.variantId,
                        },
                      })
                    }>
                    <Text style={styles.encargar}>Encargar faltantes</Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.linePrice}>{money(line.price)}</Text>
                <Text style={styles.meta}>x{line.quantity}</Text>
              </View>
            </View>
          ))}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{money(order.total)}</Text>
          </View>
          {refunded(order) > 0 ? (
            <Text style={styles.refund}>
              Reembolsado {money(refunded(order))} · saldo{' '}
              {money(order.total - refunded(order))}
            </Text>
          ) : null}
        </Card>

        {order.notes ? (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Notas</Text>
            <Text style={styles.notes}>{order.notes}</Text>
          </Card>
        ) : null}

        {(order.dueHistory ?? []).length ? (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Historial de fecha de pago</Text>
            {order.dueHistory!.map((entry, index) => (
              <View key={`${entry.at}-${index}`} style={styles.historyRow}>
                <CalendarDays size={15} color={colors.textMuted} />
                <Text style={styles.historyText}>
                  {formatDate(entry.from)} → {formatDate(entry.to)} ·{' '}
                  {formatDate(entry.at)}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}

        <View style={styles.actions}>
          {pending ? (
            <Button
              label="Registrar entrega"
              onPress={() =>
                router.push({
                  pathname: '/order/deliver',
                  params: { id: order.id },
                })
              }
            />
          ) : null}

          {canPay ? (
            <>
              <Button
                label="Registrar pago"
                variant="secondary"
                onPress={() => setPayOpen(true)}
              />
              <Button
                label="Cambiar fecha de pago"
                variant="ghost"
                onPress={() =>
                  router.push({
                    pathname: '/order/reschedule',
                    params: { id: order.id },
                  })
                }
              />
            </>
          ) : null}

          {canRefund ? (
            <Button
              label="Registrar devolución"
              variant="ghost"
              onPress={() =>
                router.push({
                  pathname: '/order/refund',
                  params: { id: order.id },
                })
              }
            />
          ) : null}
        </View>

        {pending && !order.paidAt ? (
          <>
            <View style={styles.divider} />
            <Button
              label="Cancelar pedido"
              variant="danger"
              onPress={() =>
                Alert.alert(
                  'Cancelar pedido',
                  'Se liberarán las reservas y se cerrarán los encargos pendientes.',
                  [
                    { text: 'Volver', style: 'cancel' },
                    {
                      text: 'Cancelar pedido',
                      style: 'destructive',
                      onPress: () =>
                        action.mutate({
                          id: Crypto.randomUUID(),
                          kind: 'order.cancel',
                          payload: { orderId: order.id },
                        }),
                    },
                  ],
                )
              }
            />
          </>
        ) : null}

        {(order.deliveries ?? []).length ? (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Entregas</Text>
            {order.deliveries!.map((delivery) => (
              <View key={delivery.id} style={styles.historyRow}>
                <Truck size={15} color={colors.textMuted} />
                <Text style={styles.historyText}>
                  {formatDate(delivery.at)} ·{' '}
                  {delivery.lines.reduce((sum, line) => sum + line.quantity, 0)}{' '}
                  unidades
                </Text>
              </View>
            ))}
          </Card>
        ) : null}

        {(order.refunds ?? []).length ? (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Devoluciones</Text>
            {order.refunds!.map((refund) => (
              <View key={refund.id} style={styles.historyRow}>
                <Wallet size={15} color={colors.textMuted} />
                <Text style={styles.historyText}>
                  {formatDate(refund.at)} · {money(refund.amount)} · {refund.reason}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>

      <Modal
        visible={payOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPayOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Registrar pago</Text>
            <Text style={styles.modalSubtitle}>
              {money(order.total)} · {client?.name ?? 'Cliente'}
            </Text>
            <Segmented
              value={payMethod}
              onChange={setPayMethod}
              options={[
                { value: 'cash', label: 'Efectivo' },
                { value: 'transfer', label: 'Transferencia' },
              ]}
            />
            <Field
              label="Referencia de pago (opcional)"
              value={payReference}
              onChangeText={setPayReference}
              placeholder="N.º de comprobante o transferencia"
            />
            <View style={styles.modalActions}>
              <View style={styles.modalButton}>
                <Button
                  label="Cancelar"
                  variant="secondary"
                  onPress={() => setPayOpen(false)}
                />
              </View>
              <View style={styles.modalButton}>
                <Button
                  label={payMutation.isPending ? 'Registrando…' : 'Registrar pago'}
                  loading={payMutation.isPending}
                  onPress={() => submitPayment()}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  header: { gap: 4 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.textMuted,
  },
  heading: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  badges: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  section: { gap: spacing.sm },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  line: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  lineName: { fontSize: 15, fontWeight: '600', color: colors.text },
  linePrice: { fontSize: 14, fontWeight: '700', color: colors.text },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  totalLabel: { fontSize: 15, fontWeight: '600', color: colors.text },
  totalValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  refund: { color: colors.textMuted, fontSize: 12 },
  notes: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  encargar: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 12,
    marginTop: 4,
  },
  actions: { gap: spacing.sm },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  historyText: { color: colors.textMuted, fontSize: 13 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  modalSubtitle: { fontSize: 14, color: colors.textMuted },
  modalActions: { flexDirection: 'row', gap: spacing.sm },
  modalButton: { flex: 1 },
});
