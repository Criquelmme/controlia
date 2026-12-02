import { returned, lineAttributes } from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip, EmptyState, Field } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

export default function RefundOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [restock, setRestock] = useState<Record<string, boolean>>({});
  const [method, setMethod] = useState<'cash' | 'transfer'>('cash');
  const [reason, setReason] = useState('');
  const [reference, setReference] = useState('');

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const order = query.data?.shop.orders.find((item) => item.id === id);
  const refundable = (order?.lines ?? [])
    .map((line) => ({
      line,
      available: (line.delivered ?? 0) - returned(order!, line.variantId),
    }))
    .filter((item) => item.available > 0);

  const total = refundable.reduce((sum, item) => {
    const qty = Number(quantities[item.line.variantId] || 0);
    return sum + (Number.isFinite(qty) ? qty : 0) * item.line.price;
  }, 0);

  const save = useMutation({
    mutationFn: () => {
      const lines = refundable
        .map((item) => ({
          variantId: item.line.variantId,
          quantity: Number(quantities[item.line.variantId] || 0),
          restock: restock[item.line.variantId] === true,
        }))
        .filter((line) => line.quantity > 0);
      if (!lines.length) throw new Error('Indica al menos una unidad a devolver.');
      if (!reason.trim()) throw new Error('Ingresa el motivo de la devolución.');
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'refund.create',
        payload: {
          orderId: id,
          lines,
          method,
          reason,
          reference,
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos registrar la devolución',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  function confirmRefund() {
    const hasQuantity = refundable.some(
      (item) => Number(quantities[item.line.variantId] || 0) > 0,
    );
    if (!hasQuantity) {
      Alert.alert('Sin cantidad', 'Indica al menos una unidad a devolver.');
      return;
    }
    if (!reason.trim()) {
      Alert.alert('Falta el motivo', 'Ingresa el motivo de la devolución.');
      return;
    }
    Alert.alert(
      'Confirmar reembolso',
      `Se reembolsarán ${money(total)}. ¿Confirmas registrar la devolución?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Confirmar', style: 'destructive', onPress: () => save.mutate() },
      ],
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
          <View style={styles.header}>
            <Pressable style={styles.back} onPress={() => router.back()}>
              <ChevronLeft size={18} color={colors.primary} />
              <Text style={styles.backText}>Volver</Text>
            </Pressable>
            <Text style={styles.heading}>Registrar devolución</Text>
            <Text style={styles.subtitle}>
              Solo unidades ya entregadas. El reembolso se calcula con el precio
              original del pedido.
            </Text>
          </View>

          {refundable.length ? (
            <>
              <Card style={styles.section}>
                {refundable.map(({ line, available }) => (
                  <View key={line.variantId} style={styles.line}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lineName}>{line.name}</Text>
                      <Text style={styles.meta}>
                        {lineAttributes(line)
                          .map((attribute) => attribute.value)
                          .join(' / ')}
                      </Text>
                      <Text style={styles.meta}>
                        {available} disponibles · {money(line.price)} c/u
                      </Text>
                      <View style={styles.restockRow}>
                        <Text style={styles.meta}>Vuelve al inventario</Text>
                        <Switch
                          value={restock[line.variantId] === true}
                          onValueChange={(value) =>
                            setRestock((current) => ({
                              ...current,
                              [line.variantId]: value,
                            }))
                          }
                          trackColor={{ true: colors.primary }}
                          accessibilityRole="switch"
                          accessibilityLabel={`Vuelve al inventario: ${line.name}`}
                        />
                      </View>
                    </View>
                    <View style={styles.quantityBox}>
                      <Text style={styles.smallLabel}>Cantidad (máx. {available})</Text>
                      <TextInput
                        value={quantities[line.variantId] ?? ''}
                        onChangeText={(value) => {
                          const digits = value.replace(/\D/g, '');
                          const parsed = digits ? Number(digits) : 0;
                          const clamped = Math.min(available, Math.max(0, parsed));
                          setQuantities((current) => ({
                            ...current,
                            [line.variantId]: String(clamped),
                          }));
                        }}
                        keyboardType="number-pad"
                        placeholder="0"
                        style={styles.input}
                      />
                    </View>
                  </View>
                ))}
              </Card>

              <Card style={styles.section}>
                <Text style={styles.smallLabel}>Método del reembolso</Text>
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
                <Field
                  label="Motivo"
                  value={reason}
                  onChangeText={setReason}
                  placeholder="Cambio de talla, producto defectuoso…"
                />
                <Field
                  label="Referencia (opcional)"
                  value={reference}
                  onChangeText={setReference}
                />
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Reembolso estimado</Text>
                  <Text style={styles.totalValue}>{money(total)}</Text>
                </View>
              </Card>

              <Button
                label={save.isPending ? 'Registrando…' : 'Confirmar reembolso'}
                loading={save.isPending}
                onPress={confirmRefund}
              />
            </>
          ) : (
            <EmptyState
              title="No hay unidades por devolver"
              text="Solo se pueden devolver unidades entregadas y aún no reembolsadas."
            />
          )}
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
  heading: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  section: { gap: spacing.sm },
  line: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  lineName: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  restockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  quantityBox: { width: 96 },
  smallLabel: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  input: {
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    color: colors.text,
    fontSize: 16,
    marginTop: 4,
    backgroundColor: colors.surface,
  },
  chips: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  totalLabel: { fontSize: 14, fontWeight: '600', color: colors.text },
  totalValue: { fontSize: 20, fontWeight: '800', color: colors.text },
});
