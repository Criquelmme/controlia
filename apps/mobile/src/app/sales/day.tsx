import {
  cashSessionSummary,
  isDirectSale,
  salesByDay,
  salesDayLedger,
  type Shop,
} from '@controlia/domain';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState } from '@/components/ui';
import { getShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatDate,
  formatDateTime,
  money,
  paymentMethodLabel,
} from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

const METHODS = [
  { id: 'cash', label: 'Efectivo' },
  { id: 'debit', label: 'Débito' },
  { id: 'transfer', label: 'Transferencia' },
] as const;

export default function SalesDayScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { session: authSession } = useAuth();
  const token = authSession?.access_token ?? '';

  const query = useQuery({
    queryKey: ['shop', authSession?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const shop: Shop | undefined = query.data?.shop;
  const days = useMemo(() => (shop ? salesByDay(shop) : []), [shop]);
  const day = days.find((item) => item.key === params.id);
  const session = day?.session;
  const summary = shop && session ? cashSessionSummary(shop, session) : null;

  const ledger = useMemo(
    () => (shop && day ? salesDayLedger(shop, day) : []),
    [shop, day],
  );

  const title = !day
    ? 'Detalle de ventas'
    : day.kind === 'session'
      ? `Caja del ${formatDate(day.openedAt)}`
      : `Ventas del ${formatDate(day.day)}`;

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
        <Text style={styles.headerTitle}>Detalle de ventas</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {!shop ? (
          <EmptyState title="Cargando ventas…" text="Estamos preparando el detalle." />
        ) : !day ? (
          <EmptyState
            title="No encontramos ese día de ventas"
            text="Puede que la información haya cambiado. Vuelve al historial e intenta nuevamente."
            action={
              <Button label="Volver" variant="secondary" onPress={() => router.back()} />
            }
          />
        ) : (
          <>
            <Card style={styles.infoCard}>
              <View style={styles.badgeRow}>
                <Badge
                  label={
                    day.isOpen
                      ? 'Caja abierta'
                      : day.kind === 'session'
                        ? 'Caja cerrada'
                        : 'Sin caja'
                  }
                  tone={day.isOpen ? 'green' : day.kind === 'session' ? 'blue' : 'neutral'}
                />
              </View>
              <Text style={styles.title}>{title}</Text>
              {day.kind === 'session' && session ? (
                <>
                  <SummaryLine label="Abrió" value={formatDateTime(session.openedAt)} />
                  {session.closedAt ? (
                    <SummaryLine label="Cerró" value={formatDateTime(session.closedAt)} />
                  ) : (
                    <Text style={styles.openHint}>
                      La caja sigue abierta: el total puede seguir creciendo.
                    </Text>
                  )}
                  {session.openedBy ? (
                    <SummaryLine label="Abierta por" value={session.openedBy} />
                  ) : null}
                  {session.closedBy ? (
                    <SummaryLine label="Cerrada por" value={session.closedBy} />
                  ) : null}
                  {session.openingNote ? (
                    <SummaryLine label="Nota de apertura" value={session.openingNote} />
                  ) : null}
                  {session.closeNote ? (
                    <SummaryLine label="Nota de cierre" value={session.closeNote} />
                  ) : null}
                </>
              ) : (
                <Text style={styles.legacyHint}>
                  Ventas anteriores a las cajas, agrupadas por fecha calendario.
                </Text>
              )}
            </Card>

            <Card style={styles.totalCard}>
              <Text style={styles.totalLabel}>
                Total vendido · {day.count} {day.count === 1 ? 'venta' : 'ventas'}
              </Text>
              <Text style={styles.totalValue}>{money(day.total)}</Text>
              {day.refunds > 0 ? (
                <Text style={styles.refundNote}>
                  Devoluciones descontadas: -{money(day.refunds)}
                </Text>
              ) : null}
              <View style={styles.methodRow}>
                {METHODS.map((method) => (
                  <View key={method.id} style={styles.methodCard}>
                    <Text style={styles.methodLabel}>{method.label}</Text>
                    <Text style={styles.methodValue}>
                      {money(day.byMethod[method.id] ?? 0)}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>

            {day.kind === 'session' && session && summary ? (
              <Card style={styles.cashCard}>
                <Text style={styles.cardTitle}>Arqueo de efectivo</Text>
                <SummaryLine
                  label="Efectivo inicial"
                  value={money(session.openingAmount)}
                />
                <SummaryLine label="Ventas en efectivo" value={money(summary.cashSales)} />
                <SummaryLine label="Entradas del turno" value={money(summary.cashIn)} />
                <SummaryLine label="Salidas del turno" value={`−${money(summary.cashOut)}`} />
                <SummaryLine
                  label="Reembolsos en efectivo"
                  value={`−${money(summary.cashRefunds)}`}
                />
                <View style={styles.divider} />
                <SummaryLine
                  label={day.isOpen ? 'Efectivo esperado hasta ahora' : 'Efectivo esperado'}
                  value={money(summary.expectedCash)}
                  strong
                />
                {session.countedAmount !== undefined ? (
                  <>
                    <SummaryLine
                      label="Efectivo contado"
                      value={money(session.countedAmount)}
                    />
                    <SummaryLine
                      label={
                        (summary.difference ?? 0) === 0
                          ? 'Diferencia (cuadra)'
                          : (summary.difference ?? 0) > 0
                            ? 'Diferencia (sobra)'
                            : 'Diferencia (falta)'
                      }
                      value={money(Math.abs(summary.difference ?? 0))}
                      strong
                    />
                  </>
                ) : (
                  <Text style={styles.noCountHint}>
                    {day.isOpen
                      ? 'El efectivo contado se registra al cerrar la caja.'
                      : 'Esta caja se cerró sin registrar efectivo contado.'}
                  </Text>
                )}
              </Card>
            ) : null}

            <Card style={styles.listCard}>
              <Text style={styles.cardTitle}>Bitácora de ventas y devoluciones</Text>
              {ledger.length ? (
                ledger.map((entry) => {
                  const order = entry.order;
                  if (entry.type === 'refund' && entry.refund) {
                    const refund = entry.refund;
                    return (
                      <Pressable
                        key={entry.key}
                        accessibilityRole="button"
                        accessibilityLabel={`Devolución venta #${order.number}, -${money(refund.amount)}`}
                        onPress={() => router.push(`/order/${order.id}`)}
                        style={styles.saleRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.saleNumber, styles.refundText]}>
                            Devolución · Venta #{order.number}
                          </Text>
                          <Text style={styles.saleMeta}>
                            {formatDateTime(refund.at)} · {paymentMethodLabel(refund.method)}
                            {refund.reason ? ` · ${refund.reason}` : ''}
                          </Text>
                        </View>
                        <Text style={[styles.saleTotal, styles.refundText]}>
                          -{money(refund.amount)}
                        </Text>
                      </Pressable>
                    );
                  }
                  const client = !isDirectSale(order)
                    ? shop.clients.find((item) => item.id === order.clientId)
                    : null;
                  return (
                    <Pressable
                      key={entry.key}
                      accessibilityRole="button"
                      accessibilityLabel={`Venta #${order.number}, ${money(order.total)}`}
                      onPress={() => router.push(`/order/${order.id}`)}
                      style={styles.saleRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.saleNumber}>
                          {isDirectSale(order)
                            ? `Venta #${order.number}`
                            : `Pedido #${order.number} · ${client?.name ?? 'Cliente'}`}
                        </Text>
                        <Text style={styles.saleMeta}>
                          {formatDateTime(order.paidAt ?? order.deliveredAt)} ·{' '}
                          {paymentMethodLabel(order.paymentMethod)}
                        </Text>
                      </View>
                      <Text style={styles.saleTotal}>{money(order.total)}</Text>
                    </Pressable>
                  );
                })
              ) : (
                <Text style={styles.noCountHint}>No hay ventas registradas en este día.</Text>
              )}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SummaryLine({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View style={styles.line}>
      <Text style={[styles.lineLabel, strong && styles.lineStrong]}>{label}</Text>
      <Text style={[styles.lineValue, strong && styles.lineStrong]}>{value}</Text>
    </View>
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
  infoCard: { gap: spacing.xs },
  badgeRow: { flexDirection: 'row', marginBottom: spacing.xs },
  title: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: spacing.xs },
  openHint: { fontSize: 12, color: colors.green, fontWeight: '600', marginTop: spacing.xs },
  legacyHint: { fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  lineLabel: { fontSize: 13, color: colors.textMuted, flexShrink: 1 },
  lineValue: { fontSize: 13, fontWeight: '600', color: colors.text, textAlign: 'right', flexShrink: 1 },
  lineStrong: { fontSize: 15, fontWeight: '800', color: colors.text },
  totalCard: { gap: spacing.xs },
  totalLabel: { fontSize: 13, color: colors.textMuted },
  totalValue: { fontSize: 32, fontWeight: '800', color: colors.primary, letterSpacing: -0.6 },
  refundNote: { fontSize: 12, color: colors.amber, fontWeight: '600' },
  methodRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  methodCard: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.sm,
    gap: 2,
  },
  methodLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  methodValue: { fontSize: 15, fontWeight: '800', color: colors.text },
  cashCard: { gap: spacing.xs },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: spacing.xs },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  noCountHint: { fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
  listCard: { gap: spacing.xs },
  saleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  saleNumber: { fontSize: 14, fontWeight: '600', color: colors.text },
  saleMeta: { fontSize: 12, color: colors.textMuted },
  saleTotal: { fontSize: 14, fontWeight: '700', color: colors.text },
  refundText: { color: colors.red },
});
