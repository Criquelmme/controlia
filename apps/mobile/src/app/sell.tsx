import {
  cashSessionSummary,
  openCashSession,
  variantLabel,
  type Shop,
} from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { Calculator, ChevronLeft, Minus, Plus, Trash2 } from 'lucide-react-native';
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
import { Button, Card, EmptyState, SectionTitle } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTime, money } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

type Method = 'cash' | 'debit' | 'transfer';

type CartLine = { quantity: number; unitPrice: number };

const METHODS: { id: Method; label: string }[] = [
  { id: 'cash', label: 'Efectivo' },
  { id: 'debit', label: 'Débito' },
  { id: 'transfer', label: 'Transferencia' },
];

export default function SellScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = session?.access_token ?? '';
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [method, setMethod] = useState<Method>('cash');
  const [received, setReceived] = useState('');
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const shop: Shop | undefined = query.data?.shop;
  const openSession = shop ? openCashSession(shop) : undefined;
  const currentSummary =
    shop && openSession ? cashSessionSummary(shop, openSession) : null;

  const variants = useMemo(() => {
    const list = (shop?.variants ?? []).filter((variant) => variant.active);
    const sales = new Map<string, number>();
    for (const order of shop?.orders ?? []) {
      for (const line of order.lines) {
        sales.set(line.variantId, (sales.get(line.variantId) ?? 0) + line.quantity);
      }
    }
    const term = search.trim().toLocaleLowerCase();
    const filtered = term
      ? list.filter((variant) =>
          `${variantLabel(variant)} ${variant.sku ?? ''}`.toLocaleLowerCase().includes(term),
        )
      : list;
    return filtered.sort(
      (a, b) => (sales.get(b.id) ?? 0) - (sales.get(a.id) ?? 0) || a.name.localeCompare(b.name),
    );
  }, [shop, search]);

  const lines = useMemo(
    () =>
      Object.entries(cart)
        .map(([variantId, line]) => {
          const variant = (shop?.variants ?? []).find((item) => item.id === variantId);
          return variant ? { variant, ...line } : null;
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [cart, shop],
  );

  const total = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const receivedValue = Number(received.replace(/\D/g, '')) || 0;
  const change = receivedValue >= total ? receivedValue - total : null;

  function add(variantId: string, price: number) {
    setCart((current) => {
      const line = current[variantId];
      return {
        ...current,
        [variantId]: line
          ? { ...line, quantity: line.quantity + 1 }
          : { quantity: 1, unitPrice: price },
      };
    });
  }

  function setQuantity(variantId: string, delta: number) {
    setCart((current) => {
      const line = current[variantId];
      if (!line) return current;
      const quantity = line.quantity + delta;
      if (quantity <= 0) {
        const next = { ...current };
        delete next[variantId];
        return next;
      }
      return { ...current, [variantId]: { ...line, quantity } };
    });
  }

  function setUnitPrice(variantId: string, value: string) {
    const price = Number(value.replace(/\D/g, '')) || 0;
    setCart((current) => {
      const line = current[variantId];
      if (!line) return current;
      return { ...current, [variantId]: { ...line, unitPrice: price } };
    });
  }

  async function charge() {
    if (!lines.length) {
      Alert.alert('Carrito vacío', 'Agrega al menos un producto para cobrar.');
      return;
    }
    if (!openSession) {
      Alert.alert('Caja cerrada', 'Abre la caja antes de vender.');
      return;
    }
    if (method === 'cash' && receivedValue < total) {
      Alert.alert('Monto insuficiente', 'El monto recibido es menor que el total.');
      return;
    }
    setBusy(true);
    try {
      const result = await sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'sale.create',
        payload: {
          lines: lines.map((line) => ({
            variantId: line.variant.id,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
          })),
          method,
          ...(method === 'cash' && receivedValue > 0 ? { amountReceived: receivedValue } : {}),
          sellerId: session?.user.id,
          sellerName: session?.user.email,
        },
      });
      queryClient.setQueryData(['shop', session?.user.id], result);
      setCart({});
      setReceived('');
      Alert.alert(
        'Venta registrada',
        method === 'cash' && change !== null
          ? `Total ${money(total)} · Recibido ${money(receivedValue)} · Vuelto ${money(change)}`
          : `Total ${money(total)}`,
      );
    } catch (error) {
      Alert.alert(
        'No se pudo registrar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable
            style={styles.back}
            onPress={() => router.back()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Volver">
            <ChevronLeft size={18} color={colors.primary} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <SectionTitle title="Vender" subtitle="Toca un producto para agregarlo." />
          </View>
          <Pressable
            style={styles.cashButton}
            accessibilityRole="button"
            accessibilityLabel="Resumen de caja"
            onPress={() => router.push('/cash')}>
            <Calculator size={16} color={colors.primary} />
            <Text style={styles.cashButtonText}>Caja</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {shop ? (
            openSession ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Caja abierta, ver caja"
                onPress={() => router.push('/cash')}
                style={[styles.sessionBanner, styles.sessionOpen]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sessionOpenTitle}>Caja abierta</Text>
                  <Text style={styles.sessionMeta}>
                    Desde {formatDateTime(openSession.openedAt)} ·{' '}
                    {currentSummary?.count ?? 0} ventas ·{' '}
                    {money(currentSummary?.total ?? 0)}
                  </Text>
                </View>
                <Text style={styles.sessionLink}>Ver caja</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Caja cerrada, abrir caja"
                onPress={() => router.push('/cash/open')}
                style={[styles.sessionBanner, styles.sessionClosed]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sessionClosedTitle}>Caja cerrada</Text>
                  <Text style={styles.sessionMeta}>
                    Abre una caja para empezar a vender.
                  </Text>
                </View>
                <Text style={styles.sessionClosedLink}>Abrir caja</Text>
              </Pressable>
            )
          ) : null}

          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar producto o SKU"
            placeholderTextColor={colors.textMuted}
          />

          {!variants.length ? (
            <EmptyState
              title="Sin productos"
              text="Crea productos en el Catálogo para venderlos aquí."
            />
          ) : (
            <View style={styles.grid}>
              {variants.map((variant) => (
                <Pressable
                  key={variant.id}
                  style={styles.productCard}
                  onPress={() => add(variant.id, variant.price)}>
                  <Text style={styles.productName} numberOfLines={2}>
                    {variantLabel(variant)}
                  </Text>
                  <Text style={styles.productPrice}>{money(variant.price)}</Text>
                  {variant.stock > 0 ? (
                    <Text style={styles.productStock}>{variant.stock} disponibles</Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
          )}

          {lines.length ? (
            <Card style={styles.cartCard}>
              <Text style={styles.cartTitle}>Carrito</Text>
              {lines.map((line) => (
                <View key={line.variant.id} style={styles.cartRow}>
                  <View style={styles.cartInfo}>
                    <Text style={styles.cartName} numberOfLines={1}>
                      {line.variant.name}
                    </Text>
                    <View style={styles.cartControls}>
                      <Pressable
                        style={styles.qtyButton}
                        onPress={() => setQuantity(line.variant.id, -1)}
                        accessibilityLabel="Quitar uno">
                        <Minus size={14} color={colors.text} />
                      </Pressable>
                      <Text style={styles.qty}>{line.quantity}</Text>
                      <Pressable
                        style={styles.qtyButton}
                        onPress={() => setQuantity(line.variant.id, 1)}
                        accessibilityLabel="Agregar uno">
                        <Plus size={14} color={colors.text} />
                      </Pressable>
                    </View>
                  </View>
                  <View style={styles.cartPriceBox}>
                    <TextInput
                      style={styles.priceInput}
                      value={String(line.unitPrice)}
                      onChangeText={(value) => setUnitPrice(line.variant.id, value)}
                      keyboardType="number-pad"
                      placeholder="Precio"
                      placeholderTextColor={colors.textMuted}
                    />
                    <Text style={styles.lineSubtotal}>
                      {money(line.unitPrice * line.quantity)}
                    </Text>
                  </View>
                  <Pressable
                    style={styles.removeButton}
                    onPress={() => setQuantity(line.variant.id, -line.quantity)}
                    accessibilityLabel="Quitar producto">
                    <Trash2 size={16} color={colors.red} />
                  </Pressable>
                </View>
              ))}
            </Card>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Text style={styles.total}>{money(total)}</Text>

          <View style={styles.methods}>
            {METHODS.map((item) => (
              <Pressable
                key={item.id}
                style={[styles.method, method === item.id && styles.methodActive]}
                onPress={() => setMethod(item.id)}>
                <Text
                  style={[styles.methodText, method === item.id && styles.methodTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {method === 'cash' ? (
            <View style={styles.cashRow}>
              <TextInput
                style={styles.received}
                value={received}
                onChangeText={setReceived}
                keyboardType="number-pad"
                placeholder="Recibido"
                placeholderTextColor={colors.textMuted}
              />
              <Text style={styles.change}>
                {change !== null ? `Vuelto: ${money(change)}` : ' '}
              </Text>
            </View>
          ) : null}

          <Button
            label={
              busy
                ? 'Cobrando…'
                : !openSession
                  ? 'Abre la caja para cobrar'
                  : `Cobrar ${money(total)}`
            }
            loading={busy}
            disabled={!lines.length || busy || !openSession}
            onPress={() => void charge()}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  back: { paddingVertical: 6, paddingRight: 8 },
  cashButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  cashButtonText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  sessionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  sessionOpen: { backgroundColor: colors.greenSoft, borderColor: colors.green },
  sessionClosed: { backgroundColor: colors.amberSoft, borderColor: colors.amber },
  sessionOpenTitle: { fontSize: 13, fontWeight: '700', color: colors.green },
  sessionClosedTitle: { fontSize: 13, fontWeight: '700', color: colors.amber },
  sessionMeta: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  sessionLink: { fontSize: 12, fontWeight: '700', color: colors.green },
  sessionClosedLink: { fontSize: 12, fontWeight: '700', color: colors.amber },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  productCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: spacing.md,
    gap: 4,
  },
  productName: { fontSize: 14, fontWeight: '600', color: colors.text },
  productPrice: { fontSize: 16, fontWeight: '800', color: colors.primary },
  productStock: { fontSize: 11, color: colors.textMuted },
  cartCard: { gap: spacing.sm },
  cartTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  cartInfo: { flex: 1, gap: 6 },
  cartName: { fontSize: 14, fontWeight: '600', color: colors.text },
  cartControls: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  qtyButton: {
    width: 28,
    height: 28,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qty: { minWidth: 20, textAlign: 'center', fontSize: 15, fontWeight: '700', color: colors.text },
  cartPriceBox: { alignItems: 'flex-end', gap: 2 },
  priceInput: {
    minWidth: 80,
    textAlign: 'right',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    color: colors.text,
    fontSize: 14,
  },
  lineSubtotal: { fontSize: 12, color: colors.textMuted },
  removeButton: { padding: 4 },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
  total: { fontSize: 30, fontWeight: '800', color: colors.text, textAlign: 'right' },
  methods: { flexDirection: 'row', gap: spacing.sm },
  method: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  methodActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  methodText: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  methodTextActive: { color: colors.primary },
  cashRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  received: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: 16,
  },
  change: { fontSize: 14, fontWeight: '700', color: colors.green },
});
