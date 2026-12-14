import {
  cashCategoryLabel,
  cashSummary,
  today,
  type CashMovement,
  type Shop,
} from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  ChevronLeft,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, EmptyState, SectionTitle, Segmented } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTime, money } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

const METHODS = [
  { id: 'cash', label: 'Efectivo' },
  { id: 'debit', label: 'Débito' },
  { id: 'transfer', label: 'Transferencia' },
] as const;

type Filter = 'all' | 'in' | 'out';

export default function CashScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = session?.access_token ?? '';
  const [filter, setFilter] = useState<Filter>('all');

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const shop: Shop | undefined = query.data?.shop;

  const summary = useMemo(
    () => (shop ? cashSummary(shop) : { income: 0, expense: 0, balance: 0, movements: [] }),
    [shop],
  );

  const visibleMovements = useMemo(
    () =>
      summary.movements.filter((movement) => filter === 'all' || movement.type === filter),
    [summary.movements, filter],
  );

  const voidMovement = useMutation({
    mutationFn: (movementId: string) =>
      sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'cash.void',
        payload: { movementId },
      }),
    onSuccess: (data: ShopResponse) =>
      queryClient.setQueryData(['shop', session?.user.id], data),
    onError: (error) =>
      Alert.alert(
        'No pudimos anular',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  function confirmVoid(movement: CashMovement) {
    Alert.alert(
      'Anular movimiento',
      `¿Anular "${cashCategoryLabel(movement.category)}" por ${money(movement.amount)}? Dejará de contar en el saldo.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Anular',
          style: 'destructive',
          onPress: () => voidMovement.mutate(movement.id),
        },
      ],
    );
  }

  const { totals, count, sales } = useMemo(() => {
    const key = today(new Date());
    const delivered = (shop?.orders ?? []).filter(
      (order) => order.deliveredAt?.startsWith(key) && order.paidAt,
    );
    const totals: Record<string, number> = { cash: 0, debit: 0, transfer: 0 };
    for (const order of delivered) {
      const method = order.paymentMethod ?? 'cash';
      totals[method] = (totals[method] ?? 0) + order.total;
    }
    const grandTotal = delivered.reduce((sum, order) => sum + order.total, 0);
    return {
      totals,
      count: delivered.length,
      sales: delivered.slice().reverse(),
    };
  }, [shop]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Volver">
          <ChevronLeft size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Caja chica</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Saldo de caja chica</Text>
          <Text style={[styles.balanceValue, summary.balance < 0 && styles.balanceNegative]}>
            {money(summary.balance)}
          </Text>
          <View style={styles.totalsRow}>
            <Text style={styles.totalIn}>Ingresos {money(summary.income)}</Text>
            <Text style={styles.totalOut}>Egresos {money(summary.expense)}</Text>
          </View>
          {summary.balance < 0 ? (
            <Text style={styles.negativeHint}>Saldo negativo: los egresos superan los ingresos.</Text>
          ) : null}
        </Card>

        <View style={styles.actionsRow}>
          <Pressable
            style={[styles.actionButton, styles.actionIn]}
            accessibilityRole="button"
            onPress={() => router.push('/cash/move?type=in')}>
            <ArrowDownLeft size={18} color={colors.green} />
            <Text style={[styles.actionText, { color: colors.green }]}>Ingreso</Text>
          </Pressable>
          <Pressable
            style={[styles.actionButton, styles.actionOut]}
            accessibilityRole="button"
            onPress={() => router.push('/cash/move?type=out')}>
            <ArrowUpRight size={18} color={colors.red} />
            <Text style={[styles.actionText, { color: colors.red }]}>Egreso</Text>
          </Pressable>
        </View>

        <Segmented
          options={[
            { value: 'all', label: 'Todos' },
            { value: 'in', label: 'Ingresos' },
            { value: 'out', label: 'Egresos' },
          ]}
          value={filter}
          onChange={setFilter}
        />

        {visibleMovements.length ? (
          <Card style={styles.listCard}>
            <Text style={styles.listTitle}>Movimientos</Text>
            {visibleMovements.map((movement) => {
              const incoming = movement.type === 'in';
              const voided = Boolean(movement.voidedAt);
              return (
                <View
                  key={movement.id}
                  style={[styles.movementRow, voided && styles.movementVoided]}>
                  <View
                    style={[
                      styles.movementIcon,
                      incoming ? styles.iconIn : styles.iconOut,
                    ]}>
                    {incoming ? (
                      <ArrowDownLeft size={16} color={colors.green} />
                    ) : (
                      <ArrowUpRight size={16} color={colors.red} />
                    )}
                  </View>
                  <View style={styles.movementInfo}>
                    <Text style={styles.movementTitle} numberOfLines={1}>
                      {cashCategoryLabel(movement.category)}
                      {voided ? ' · Anulado' : ''}
                    </Text>
                    <Text style={styles.movementMeta} numberOfLines={2}>
                      {formatDateTime(movement.at)}
                      {movement.note ? ` · ${movement.note}` : ''}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.movementAmount,
                      incoming ? styles.amountIn : styles.amountOut,
                      voided && styles.amountVoided,
                    ]}>
                    {incoming ? '+' : '−'}
                    {money(movement.amount)}
                  </Text>
                  {!voided ? (
                    <Pressable
                      onPress={() => confirmVoid(movement)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Anular movimiento">
                      <Ban size={16} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </Card>
        ) : (
          <EmptyState
            title={filter === 'all' ? 'Sin movimientos' : 'Sin movimientos en este filtro'}
            text="Registra el fondo inicial, compras de insumos o gastos extra con los botones de arriba."
          />
        )}

        <SectionTitle
          title={`Ventas de hoy (${count})`}
          subtitle="Resumen informativo del día. No afecta el saldo de la caja chica."
        />

        <Card style={styles.totalCard}>
          <Text style={styles.totalLabel}>Total vendido hoy</Text>
          <Text style={styles.totalValue}>
            {money(totals.cash + totals.debit + totals.transfer)}
          </Text>
        </Card>

        <View style={styles.methodRow}>
          {METHODS.map((method) => (
            <Card key={method.id} style={styles.methodCard}>
              <Text style={styles.methodLabel}>{method.label}</Text>
              <Text style={styles.methodValue}>{money(totals[method.id] ?? 0)}</Text>
            </Card>
          ))}
        </View>

        {sales.length ? (
          <Card style={styles.listCard}>
            <Text style={styles.listTitle}>Últimas ventas</Text>
            {sales.slice(0, 20).map((order) => (
              <View key={order.id} style={styles.saleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.saleNumber}>Venta #{order.number}</Text>
                  <Text style={styles.saleMeta}>
                    {formatDateTime(order.deliveredAt)} ·{' '}
                    {METHODS.find((m) => m.id === (order.paymentMethod ?? 'cash'))?.label ??
                      order.paymentMethod}
                  </Text>
                </View>
                <Text style={styles.saleTotal}>{money(order.total)}</Text>
              </View>
            ))}
          </Card>
        ) : (
          <EmptyState
            title="Sin ventas hoy"
            text="Cuando registres una venta desde Vender, aparecerá acá."
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  balanceCard: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xl },
  balanceLabel: { fontSize: 13, color: colors.textMuted },
  balanceValue: { fontSize: 34, fontWeight: '800', color: colors.primary },
  balanceNegative: { color: colors.red },
  totalsRow: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.xs },
  totalIn: { fontSize: 12, fontWeight: '600', color: colors.green },
  totalOut: { fontSize: 12, fontWeight: '600', color: colors.red },
  negativeHint: { fontSize: 12, color: colors.red, marginTop: spacing.xs, textAlign: 'center' },
  actionsRow: { flexDirection: 'row', gap: spacing.sm },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  actionIn: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  actionOut: { borderColor: colors.red, backgroundColor: colors.redSoft },
  actionText: { fontSize: 15, fontWeight: '700' },
  totalCard: { gap: 2, alignItems: 'center' },
  totalLabel: { fontSize: 13, color: colors.textMuted },
  totalValue: { fontSize: 32, fontWeight: '800', color: colors.primary },
  methodRow: { flexDirection: 'row', gap: spacing.sm },
  methodCard: { flex: 1, gap: 2 },
  methodLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  methodValue: { fontSize: 18, fontWeight: '800', color: colors.text },
  listCard: { gap: spacing.xs },
  listTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: spacing.xs },
  movementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  movementVoided: { opacity: 0.5 },
  movementIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconIn: { backgroundColor: colors.greenSoft },
  iconOut: { backgroundColor: colors.redSoft },
  movementInfo: { flex: 1, gap: 2 },
  movementTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  movementMeta: { fontSize: 12, color: colors.textMuted },
  movementAmount: { fontSize: 14, fontWeight: '700' },
  amountIn: { color: colors.green },
  amountOut: { color: colors.red },
  amountVoided: { textDecorationLine: 'line-through' },
  saleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  saleNumber: { fontSize: 14, fontWeight: '600', color: colors.text },
  saleMeta: { fontSize: 12, color: colors.textMuted },
  saleTotal: { fontSize: 14, fontWeight: '700', color: colors.text },
});
