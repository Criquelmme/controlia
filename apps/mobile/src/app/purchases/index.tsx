import type { Purchase, Shop, Supplier } from '@controlia/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronLeft, Pencil, Search, ShoppingCart } from 'lucide-react-native';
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
  EmptyState,
  ListTotal,
  SectionTitle,
  Segmented,
} from '@/components/ui';
import { getShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, money } from '@/lib/format';
import { colors, spacing } from '@/theme';

type Filter = 'all' | 'pending' | 'paid';

function pendingOf(purchase: Purchase): number {
  return Math.max(0, purchase.total - purchase.paidAmount);
}

export default function PurchasesScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const token = session?.access_token ?? '';
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop: Shop | undefined = query.data?.shop;
  const purchases = useMemo(
    () =>
      [...(shop?.purchases ?? [])].sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          b.createdAt.localeCompare(a.createdAt) ||
          b.id.localeCompare(a.id),
      ),
    [shop],
  );
  const supplierById = useMemo(() => {
    const map = new Map<string, Supplier>();
    for (const supplier of shop?.suppliers ?? []) map.set(supplier.id, supplier);
    return map;
  }, [shop]);

  const pendingCount = purchases.filter((purchase) => pendingOf(purchase) > 0).length;
  const term = search.trim().toLocaleLowerCase();
  const visible = purchases.filter((purchase) => {
    const pending = pendingOf(purchase);
    if (filter === 'pending' && pending <= 0) return false;
    if (filter === 'paid' && pending > 0) return false;
    if (!term) return true;
    const supplier = purchase.supplierId
      ? supplierById.get(purchase.supplierId)?.name ?? ''
      : '';
    const products = (purchase.items ?? []).map((item) => item.name).join(' ');
    return `${purchase.description} ${purchase.notes} ${supplier} ${products}`
      .toLocaleLowerCase()
      .includes(term);
  });

  const total = visible.reduce((sum, purchase) => sum + purchase.total, 0);
  const paid = visible.reduce((sum, purchase) => sum + purchase.paidAmount, 0);
  const pending = visible.reduce((sum, purchase) => sum + pendingOf(purchase), 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()} hitSlop={10}>
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <SectionTitle
          title="Compras"
          subtitle="Guarda tus compras realizadas, el proveedor, qué compraste y los montos."
        />

        <Button
          label="Registrar compra"
          onPress={() => router.push('/purchases/edit')}
        />

        <Card style={styles.filters}>
          <Segmented
            options={[
              { value: 'all', label: 'Todas' },
              { value: 'pending', label: 'Por pagar' },
              { value: 'paid', label: 'Pagadas' },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <View style={styles.searchBox}>
            <Search size={16} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar compra o proveedor…"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <Text style={styles.summary}>
            {purchases.length} {purchases.length === 1 ? 'compra' : 'compras'} ·{' '}
            {pendingCount} por pagar
          </Text>
        </Card>

        {query.isLoading && !shop ? (
          <EmptyState title="Cargando compras…" text="Un momento." />
        ) : !purchases.length ? (
          <EmptyState
            title="Aún no tienes compras registradas"
            text="Registra cada compra con su proveedor, detalle y montos para llevar el control."
            action={
              <Button
                label="Registrar primera compra"
                onPress={() => router.push('/purchases/edit')}
              />
            }
          />
        ) : !visible.length ? (
          <EmptyState
            title="Sin resultados"
            text="Prueba con otro filtro o término de búsqueda."
          />
        ) : (
          <>
            <ListTotal
              label="Total de compras"
              value={money(total)}
              note={`${visible.length} ${visible.length === 1 ? 'compra' : 'compras'} · Pagado ${money(
                paid,
              )} · Pendiente ${money(pending)}`}
            />
            <View style={styles.list}>
              {visible.map((purchase) => {
                const supplier = purchase.supplierId
                  ? supplierById.get(purchase.supplierId)
                  : undefined;
                const pendingAmount = pendingOf(purchase);
                const status =
                  pendingAmount <= 0
                    ? { label: 'Pagada', tone: 'green' as const }
                    : purchase.paidAmount > 0
                      ? { label: 'Parcial', tone: 'amber' as const }
                      : { label: 'Por pagar', tone: 'red' as const };
                return (
                  <Card key={purchase.id} style={styles.card}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: '/purchases/edit',
                          params: { id: purchase.id },
                        })
                      }>
                      <View style={styles.topRow}>
                        <View style={styles.iconBox}>
                          <ShoppingCart size={18} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.name}>{purchase.description}</Text>
                          <Text style={styles.meta}>
                            {supplier?.name ?? 'Sin proveedor'} ·{' '}
                            {formatDate(purchase.date)}
                          </Text>
                        </View>
                        <Badge label={status.label} tone={status.tone} />
                      </View>
                      {purchase.notes ? (
                        <Text style={styles.notes}>{purchase.notes}</Text>
                      ) : null}
                      {purchase.items?.length ? (
                        <View style={styles.itemsBox}>
                          {purchase.items.map((item) => (
                            <View key={item.variantId} style={styles.itemRow}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.itemName}>
                                  {item.quantity} × {item.name}
                                </Text>
                                <Text style={styles.itemMeta}>
                                  Precio registrado: {money(item.unitPrice)} c/u
                                </Text>
                              </View>
                              <Text style={styles.itemSubtotal}>
                                {money(item.unitPrice * item.quantity)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                      <View style={styles.amounts}>
                        <View style={styles.amountBox}>
                          <Text style={styles.amountLabel}>Total</Text>
                          <Text style={styles.amountValue}>
                            {money(purchase.total)}
                          </Text>
                        </View>
                        <View style={styles.amountBox}>
                          <Text style={styles.amountLabel}>Pagado</Text>
                          <Text style={styles.amountValue}>
                            {money(purchase.paidAmount)}
                          </Text>
                        </View>
                        {pendingAmount > 0 ? (
                          <View style={styles.amountBox}>
                            <Text style={styles.amountLabel}>Pendiente</Text>
                            <Text style={[styles.amountValue, { color: colors.amber }]}>
                              {money(pendingAmount)}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </Pressable>
                    <View style={styles.actions}>
                      <Pressable
                        style={styles.actionButton}
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({
                            pathname: '/purchases/edit',
                            params: { id: purchase.id },
                          })
                        }>
                        <Pencil size={15} color={colors.textMuted} />
                        <Text style={styles.actionSecondary}>Editar</Text>
                      </Pressable>
                    </View>
                  </Card>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  filters: { gap: spacing.sm },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceMuted,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    paddingVertical: 10,
    fontSize: 14,
  },
  summary: { fontSize: 12, color: colors.textMuted },
  list: { gap: spacing.sm },
  card: { gap: spacing.md },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  notes: { fontSize: 13, color: colors.textMuted, marginTop: spacing.sm, lineHeight: 19 },
  itemsBox: {
    gap: spacing.xs,
    marginTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  itemName: { fontSize: 13, fontWeight: '600', color: colors.text },
  itemMeta: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  itemSubtotal: { fontSize: 13, fontWeight: '700', color: colors.text },
  amounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    marginTop: spacing.md,
  },
  amountBox: { gap: 2 },
  amountLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  amountValue: { fontSize: 14, color: colors.text, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    gap: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  actionButton: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionSecondary: { color: colors.textMuted, fontWeight: '700', fontSize: 13 },
});
