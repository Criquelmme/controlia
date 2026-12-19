import {
  cashSessionSummary,
  isDirectSale,
  missing,
  openCashSession,
  reserved,
  today,
  type Shop,
} from '@controlia/domain';
import { useQuery } from '@tanstack/react-query';
import { useNetInfo } from '@react-native-community/netinfo';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  Boxes,
  Package,
  PackageX,
  Plus,
  ShoppingBag,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react-native';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Badge,
  Card,
  EmptyState,
  ListTotal,
  Metric,
  OfflineBanner,
  orderStatusInfo,
  paymentStatusInfo,
  SectionTitle,
} from '@/components/ui';
import { getShop } from '@/lib/api';
import { MenuButton } from '@/components/MenuDrawer';
import { useAuth } from '@/lib/auth';
import { formatDate, formatDateTime, money } from '@/lib/format';
import { SellFab } from '@/components/SellFab';
import { colors, gradient, radius, spacing } from '@/theme';

const QUICK_LINKS = [
  { label: 'Clientes', icon: Users, route: '/client' },
  { label: 'Encargos', icon: Package, route: '/supply' },
  { label: 'Proveedores', icon: Truck, route: '/suppliers' },
  { label: 'Ventas', icon: TrendingUp, route: '/sales' },
] as const;

export default function DashboardScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const net = useNetInfo();
  const token = session?.access_token ?? '';
  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const shop: Shop | undefined = query.data?.shop;
  const pendingOrders = shop?.orders.filter((order) => order.status === 'pending') ?? [];
  const pendingPayments = (shop?.orders ?? []).filter(
    (order) => order.status !== 'cancelled' && !order.paidAt,
  );
  const overdue = pendingPayments.filter(
    (order) => !!order.dueDate && order.dueDate < today(),
  );
  const pendingTotal = pendingPayments.reduce((sum, order) => sum + order.total, 0);
  const missingUnits =
    shop?.orders.reduce((sum, order) => sum + missing(order), 0) ?? 0;
  const availableUnits =
    shop?.variants.reduce(
      (sum, variant) => sum + Math.max(0, variant.stock - reserved(shop, variant.id)),
      0,
    ) ?? 0;
  const openSession = shop ? openCashSession(shop) : undefined;
  const currentSummary =
    shop && openSession ? cashSessionSummary(shop, openSession) : null;
  const allOrders = shop?.orders ?? [];
  // Las ventas de "Vender" se guardan como pedidos entregados y pagados, pero
  // para el usuario son ventas directas, no pedidos con cliente.
  const directSales = allOrders
    .filter((order) => isDirectSale(order) && order.status !== 'cancelled')
    .sort((a, b) => b.number - a.number);
  const customerOrders = allOrders
    .filter((order) => !isDirectSale(order) && order.status !== 'cancelled')
    .sort((a, b) => b.number - a.number);
  const directSalesTotal = directSales.reduce((sum, order) => sum + order.total, 0);
  const customerOrdersTotal = customerOrders.reduce((sum, order) => sum + order.total, 0);
  const paymentMethodLabel = (method?: string) =>
    method === 'debit' ? 'Débito' : method === 'transfer' ? 'Transferencia' : 'Efectivo';

  const dateLabel = new Intl.DateTimeFormat('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const businessName = shop?.settings.businessName;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <OfflineBanner visible={net.isConnected === false} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.primary}
          />
        }>
        <View style={styles.topBar}>
          <MenuButton />
          <View style={{ flex: 1 }}>
            <Text style={styles.topBarTitle} numberOfLines={1}>
              {businessName ?? 'Controlia'}
            </Text>
          </View>
        </View>

        <LinearGradient
          colors={gradient.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}>
          <Text style={styles.heroEyebrow}>{dateLabel.toUpperCase()}</Text>
          <Text style={styles.heroGreeting}>
            {greeting}
            {businessName ? `, ${businessName}` : ''}
          </Text>
          <Text style={styles.heroText}>
            Todo lo que necesitas para llevar el ritmo de tu negocio.
          </Text>
          <View style={styles.heroActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/order/new')}
              style={styles.heroPrimary}>
              <ShoppingBag size={16} color={colors.background} />
              <Text style={styles.heroPrimaryText}>Nuevo pedido</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/product/edit')}
              style={styles.heroSecondary}>
              <Package size={16} color={colors.white} />
              <Text style={styles.heroSecondaryText}>Producto</Text>
            </Pressable>
          </View>
        </LinearGradient>

        {query.isLoading && !shop ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.loadingText}>Preparando tu tienda…</Text>
          </View>
        ) : query.isError && !shop ? (
          <EmptyState
            title="No pudimos cargar tu tienda"
            text={
              query.error instanceof Error
                ? query.error.message
                : 'Revisa tu conexión e intenta nuevamente.'
            }
          />
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                openSession && currentSummary
                  ? `Vendido en esta caja: ${money(currentSummary.total)}. Ver detalle en Caja`
                  : 'Caja cerrada. Abrir caja'
              }
              onPress={() => router.push(openSession ? '/cash' : '/cash/open')}>
              <Card style={[styles.soldCard, !openSession && styles.soldCardClosed]}>
                <View style={styles.soldInfo}>
                  <Text style={[styles.soldLabel, !openSession && styles.soldLabelClosed]}>
                    {openSession ? 'Vendido en esta caja' : 'Caja cerrada'}
                  </Text>
                  <Text style={styles.soldValue}>
                    {money(currentSummary?.total ?? 0)}
                  </Text>
                  <Text style={styles.soldNote}>
                    {openSession && currentSummary
                      ? `${currentSummary.count} ${currentSummary.count === 1 ? 'venta' : 'ventas'} · abierta ${formatDateTime(openSession.openedAt)} · toca para ver Caja`
                      : 'Abre una caja para empezar a vender'}
                  </Text>
                </View>
                <View
                  style={[
                    styles.soldIcon,
                    !openSession && styles.soldIconClosed,
                  ]}>
                  <TrendingUp size={22} color={openSession ? colors.green : colors.amber} />
                </View>
              </Card>
            </Pressable>

            <View style={styles.quickRow}>
              {QUICK_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Pressable
                    key={item.label}
                    accessibilityRole="button"
                    accessibilityLabel={`Ir a ${item.label}`}
                    onPress={() => router.push(item.route)}
                    style={({ pressed }) => [
                      styles.quickTile,
                      pressed && { opacity: 0.7 },
                    ]}>
                    <View style={styles.quickIcon}>
                      <Icon size={18} color={colors.primary} />
                    </View>
                    <Text style={styles.quickLabel}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.metrics}>
              <Metric
                label="Por cobrar"
                value={money(pendingTotal)}
                note={overdue.length ? `${overdue.length} pagos vencidos` : 'Sin pagos vencidos'}
                tone={overdue.length ? 'red' : 'neutral'}
                icon={<Wallet size={18} color={overdue.length ? colors.red : colors.textMuted} />}
              />
              <Metric
                label="Pedidos pendientes"
                value={String(pendingOrders.length).padStart(2, '0')}
                note="Por preparar o entregar"
                icon={<ShoppingBag size={18} color={colors.textMuted} />}
              />
              <Metric
                label="Unidades faltantes"
                value={String(missingUnits).padStart(2, '0')}
                note="Por conseguir"
                tone={missingUnits ? 'amber' : 'green'}
                icon={<PackageX size={18} color={missingUnits ? colors.amber : colors.green} />}
              />
              <Metric
                label="Unidades disponibles"
                value={String(availableUnits).padStart(2, '0')}
                note="Listas para vender"
                tone="green"
                icon={<Boxes size={18} color={colors.green} />}
              />
            </View>

            {query.dataUpdatedAt ? (
              <Text style={styles.updated}>
                Datos del {formatDateTime(query.dataUpdatedAt)}
                {query.isError ? ' · sin conexión con la API' : ''}
              </Text>
            ) : null}

            <SectionTitle
              title="Últimas ventas"
              subtitle="Ventas directas registradas desde Vender."
            />
            {directSales.length ? (
              <View style={styles.list}>
                <ListTotal
                  label="Total de ventas directas"
                  value={money(directSalesTotal)}
                  note={`${directSales.length} ${directSales.length === 1 ? 'venta' : 'ventas'}`}
                />
                {directSales.slice(0, 5).map((order) => (
                  <Pressable
                    key={order.id}
                    accessibilityRole="button"
                    onPress={() => router.push(`/order/${order.id}`)}>
                    <Card style={styles.orderCard}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.orderClient}>
                          Venta #{String(order.number).padStart(4, '0')}
                        </Text>
                        <Text style={styles.orderMeta}>
                          {formatDateTime(order.paidAt ?? order.createdAt)} ·{' '}
                          {paymentMethodLabel(order.paymentMethod)}
                        </Text>
                      </View>
                      <Text style={styles.orderTotal}>{money(order.total)}</Text>
                    </Card>
                  </Pressable>
                ))}
                {directSales.length > 5 ? (
                  <Text style={styles.more}>
                    Mostrando las 5 más recientes de {directSales.length}.
                  </Text>
                ) : null}
              </View>
            ) : (
              <EmptyState
                title="Aún no registras ventas"
                text="Cuando vendas desde Vender, aparecerán acá."
                action={
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push('/sell')}
                    style={styles.emptyAction}>
                    <Plus size={16} color={colors.background} />
                    <Text style={styles.emptyActionText}>Ir a Vender</Text>
                  </Pressable>
                }
              />
            )}

            <SectionTitle
              title="Últimos pedidos"
              subtitle="Encargos con cliente."
            />
            {customerOrders.length ? (
              <View style={styles.list}>
                <ListTotal
                  label="Total de pedidos"
                  value={money(customerOrdersTotal)}
                  note={`${customerOrders.length} ${customerOrders.length === 1 ? 'pedido' : 'pedidos'}`}
                />
                {customerOrders.slice(0, 5).map((order) => {
                  const client = shop?.clients.find((item) => item.id === order.clientId);
                  const status = orderStatusInfo(order);
                  const payment = paymentStatusInfo(order);
                  return (
                    <Pressable
                      key={order.id}
                      accessibilityRole="button"
                      onPress={() => router.push(`/order/${order.id}`)}>
                      <Card style={styles.orderCard}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.orderClient}>
                            {client?.name ?? 'Cliente'}
                          </Text>
                          <Text style={styles.orderMeta}>
                            #{String(order.number).padStart(4, '0')} ·{' '}
                            {formatDate(order.createdAt)}
                          </Text>
                          <View style={styles.orderBadges}>
                            <Badge label={status.label} tone={status.tone} />
                            {payment ? (
                              <Badge label={payment.label} tone={payment.tone} />
                            ) : null}
                          </View>
                        </View>
                        <Text style={styles.orderTotal}>{money(order.total)}</Text>
                      </Card>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <EmptyState
                title="Sin pedidos por ahora"
                text="Cuando crees un pedido con un cliente, podrás seguir su entrega y su pago desde aquí."
                action={
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push('/order/new')}
                    style={styles.emptyAction}>
                    <Plus size={16} color={colors.background} />
                    <Text style={styles.emptyActionText}>Crear pedido</Text>
                  </Pressable>
                }
              />
            )}

            <SectionTitle title="Tu inventario" subtitle="Disponibilidad actual." />
            <Card style={styles.summaryCard}>
              <SummaryRow label="Productos registrados" value={String(shop?.variants.length ?? 0)} />
              <SummaryRow
                label="Clientes"
                value={String(shop?.clients.length ?? 0)}
              />
              <SummaryRow
                label="Ventas directas"
                value={String(directSales.length)}
              />
              <SummaryRow
                label="Pedidos entregados"
                value={String(customerOrders.filter((order) => order.status === 'delivered').length)}
              />
            </Card>
          </>
        )}
      </ScrollView>
      <SellFab />
    </SafeAreaView>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  topBarTitle: { fontSize: 18, fontWeight: '800', color: colors.text, flexShrink: 1 },
  hero: {
    borderRadius: 24,
    padding: spacing.xl,
    gap: spacing.xs,
    overflow: 'hidden',
  },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: colors.green,
  },
  heroGreeting: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.5,
    lineHeight: 32,
  },
  heroText: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  heroActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  heroPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  heroPrimaryText: { color: colors.background, fontWeight: '700', fontSize: 14 },
  heroSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  heroSecondaryText: { color: colors.white, fontWeight: '700', fontSize: 14 },
  soldCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryDark,
  },
  soldInfo: { flex: 1, gap: 2 },
  soldCardClosed: { backgroundColor: colors.amberSoft, borderColor: colors.amber },
  soldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.green,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  soldLabelClosed: { color: colors.amber },
  soldValue: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.8,
  },
  soldNote: { fontSize: 12, color: colors.textMuted },
  soldIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soldIconClosed: { backgroundColor: colors.amberSoft },
  loading: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  loadingText: { color: colors.textMuted },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickTile: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  updated: { fontSize: 12, color: colors.textMuted, marginTop: -4 },
  list: { gap: spacing.sm },
  orderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  orderClient: { fontSize: 15, fontWeight: '600', color: colors.text },
  orderMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  orderBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  orderTotal: { fontSize: 15, fontWeight: '700', color: colors.text },
  emptyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    marginTop: spacing.sm,
  },
  emptyActionText: { color: colors.background, fontWeight: '700', fontSize: 14 },
  more: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  summaryCard: { gap: spacing.sm },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  summaryLabel: { color: colors.textMuted, fontSize: 14 },
  summaryValue: { color: colors.text, fontSize: 15, fontWeight: '700' },
});
