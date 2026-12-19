import { isDirectSale, missing, type Order } from '@controlia/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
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
  ListTotal,
  orderStatusInfo,
  paymentStatusInfo,
  SectionTitle,
} from '@/components/ui';
import { getShop } from '@/lib/api';
import { MenuButton } from '@/components/MenuDrawer';
import { useAuth } from '@/lib/auth';
import { formatDate, money } from '@/lib/format';
import { SellFab } from '@/components/SellFab';
import { colors, radius, spacing } from '@/theme';

type Filter = 'all' | 'pending' | 'ready' | 'missing' | 'delivered';

export default function OrdersScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const token = session?.access_token ?? '';
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop = query.data?.shop;

  const orders = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return [...(shop?.orders ?? [])]
      .filter((order) => {
        if (filter === 'pending') return order.status === 'pending';
        if (filter === 'ready') return order.status === 'pending' && !missing(order);
        if (filter === 'missing') return missing(order) > 0;
        if (filter === 'delivered') return order.status === 'delivered';
        return true;
      })
      .filter((order) => {
        if (!term) return true;
        const client = shop?.clients.find((item) => item.id === order.clientId);
        return `#${order.number} ${client?.name ?? ''} ${order.lines
          .map((line) => line.name)
          .join(' ')}`
          .toLocaleLowerCase()
          .includes(term);
      })
      .sort((a, b) => b.number - a.number);
  }, [shop, search, filter]);

  const countedOrders = useMemo(
    () => orders.filter((order) => order.status !== 'cancelled'),
    [orders],
  );
  const ordersTotal = countedOrders.reduce((sum, order) => sum + order.total, 0);
  const cancelledCount = orders.length - countedOrders.length;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionTitle
          title="Pedidos"
          subtitle="De lo que te pidieron a lo que ya entregaste."
          right={<MenuButton />}
        />
        <Button label="Nuevo pedido" onPress={() => router.push('/order/new')} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar cliente, pedido o producto…"
          placeholderTextColor={colors.textMuted}
          style={styles.search}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chips}>
            {[
              ['all', 'Todos'],
              ['pending', 'Pendientes'],
              ['ready', 'Listos'],
              ['missing', 'Con faltantes'],
              ['delivered', 'Entregados'],
            ].map(([value, label]) => (
              <Chip
                key={value}
                label={label}
                active={filter === value}
                onPress={() => setFilter(value as Filter)}
              />
            ))}
          </View>
        </ScrollView>

        {orders.length ? (
          <>
            <ListTotal
              label="Total de pedidos"
              value={money(ordersTotal)}
              note={`${countedOrders.length} ${countedOrders.length === 1 ? 'pedido' : 'pedidos'}${
                cancelledCount ? ` · ${cancelledCount} cancelados no incluidos` : ''
              }`}
            />
            <View style={styles.list}>
            {orders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                clientName={
                  shop?.clients.find((item) => item.id === order.clientId)?.name ??
                  'Cliente'
                }
                onPress={() => router.push(`/order/${order.id}`)}
              />
            ))}
            </View>
          </>
        ) : query.isLoading ? (
          <EmptyState title="Cargando pedidos…" text="Un momento." />
        ) : (
          <EmptyState
            title={shop?.orders.length ? 'Sin pedidos en esta vista' : 'El comienzo de una nueva venta'}
            text={
              shop?.orders.length
                ? 'Prueba otra búsqueda o cambia el filtro.'
                : 'Crea tu primer pedido y sigue su entrega y su pago.'
            }
            action={
              <Button
                label="Crear pedido"
                onPress={() => router.push('/order/new')}
              />
            }
          />
        )}

        <Pressable style={styles.addRow} onPress={() => router.push('/order/new')}>
          <Plus size={16} color={colors.primary} />
          <Text style={styles.addText}>Crear pedido</Text>
        </Pressable>
      </ScrollView>
      <SellFab />
    </SafeAreaView>
  );
}

function OrderCard({
  order,
  clientName,
  onPress,
}: {
  order: Order;
  clientName: string;
  onPress: () => void;
}) {
  const status = orderStatusInfo(order);
  const payment = paymentStatusInfo(order);
  const directSale = isDirectSale(order);
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.client}>
              {directSale
                ? `Venta #${String(order.number).padStart(4, '0')}`
                : clientName}
            </Text>
            <Text style={styles.meta}>
              {directSale
                ? formatDate(order.paidAt ?? order.createdAt)
                : `#${String(order.number).padStart(4, '0')} · ${formatDate(order.createdAt)}`}
            </Text>
          </View>
          <Text style={styles.total}>{money(order.total)}</Text>
          <ChevronRight size={16} color={colors.textMuted} />
        </View>
        <View style={styles.badges}>
          <Badge label={status.label} tone={status.tone} />
          {payment ? <Badge label={payment.label} tone={payment.tone} /> : null}
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  search: {
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: 15,
  },
  chips: { flexDirection: 'row', gap: spacing.sm },
  list: { gap: spacing.sm },
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  client: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  total: { fontSize: 15, fontWeight: '700', color: colors.text },
  badges: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  addRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.md,
  },
  addText: { color: colors.primary, fontWeight: '700' },
});
