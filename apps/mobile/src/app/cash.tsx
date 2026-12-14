import { today, type Shop } from '@controlia/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, EmptyState, SectionTitle } from '@/components/ui';
import { getShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTime, money } from '@/lib/format';
import { colors, spacing } from '@/theme';

const METHODS = [
  { id: 'cash', label: 'Efectivo' },
  { id: 'debit', label: 'Débito' },
  { id: 'transfer', label: 'Transferencia' },
] as const;

export default function CashScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const token = session?.access_token ?? '';

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const shop: Shop | undefined = query.data?.shop;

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
        <Text style={styles.headerTitle}>Resumen de caja</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <SectionTitle
          title={`Caja de hoy (${count} ventas)`}
          subtitle="Ventas registradas en el día, agrupadas por método de pago."
        />

        <Card style={styles.totalCard}>
          <Text style={styles.totalLabel}>Total del día</Text>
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
  totalCard: { gap: 2, alignItems: 'center' },
  totalLabel: { fontSize: 13, color: colors.textMuted },
  totalValue: { fontSize: 32, fontWeight: '800', color: colors.primary },
  methodRow: { flexDirection: 'row', gap: spacing.sm },
  methodCard: { flex: 1, gap: 2 },
  methodLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  methodValue: { fontSize: 18, fontWeight: '800', color: colors.text },
  listCard: { gap: spacing.xs },
  listTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: spacing.xs },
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
