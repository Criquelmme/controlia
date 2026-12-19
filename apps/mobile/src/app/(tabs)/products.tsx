import {
  reserved,
  salePrice,
  variantLabel,
  type PriceMode,
  type Rounding,
  type Shop,
} from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { Check, Plus, Tag } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Alert,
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
  SectionTitle,
  Segmented,
} from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { MenuButton } from '@/components/MenuDrawer';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { SellFab } from '@/components/SellFab';
import { colors, radius, spacing } from '@/theme';

type Tab = 'catalog' | 'pricing';

export default function ProductsScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = session?.access_token ?? '';
  const [tab, setTab] = useState<Tab>('catalog');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [percents, setPercents] = useState<Record<string, string>>({});
  const [bulk, setBulk] = useState('30');
  const [mode, setMode] = useState<PriceMode>('markup');
  const [rounding, setRounding] = useState<Rounding>('none');

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const shop: Shop | undefined = query.data?.shop;
  const variants = useMemo(() => {
    const list = shop?.variants ?? [];
    const term = search.trim().toLocaleLowerCase();
    if (!term) return list;
    return list.filter((variant) =>
      `${variantLabel(variant)} ${variant.sku ?? ''}`
        .toLocaleLowerCase()
        .includes(term),
    );
  }, [shop, search]);

  const selectedIds = variants
    .filter((variant) => selected[variant.id] && variant.purchasePrice !== undefined)
    .map((variant) => variant.id);

  const inventoryUnits = variants.reduce((sum, variant) => sum + variant.stock, 0);
  const inventoryValue = variants.reduce(
    (sum, variant) => sum + variant.price * variant.stock,
    0,
  );

  const applyPrices = useMutation({
    mutationFn: () => {
      if (!selectedIds.length) throw new Error('Selecciona al menos un producto.');
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'variant.prices',
        payload: {
          mode,
          rounding,
          items: selectedIds.map((variantId) => {
            const variant = variants.find((item) => item.id === variantId)!;
            return {
              variantId,
              profitPercent: Number(
                percents[variantId] ?? variant.profitPercent ?? 0,
              ),
            };
          }),
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      setSelected({});
      Alert.alert('Precios actualizados', 'Los cambios quedaron guardados.');
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos actualizar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  function toggle(variantId: string) {
    setSelected((current) => ({ ...current, [variantId]: !current[variantId] }));
  }

  function applyBulk() {
    const value = Number(bulk);
    if (!Number.isFinite(value) || value < 0) {
      Alert.alert('Margen inválido', 'Ingresa un porcentaje válido.');
      return;
    }
    const nextSelected: Record<string, boolean> = { ...selected };
    const nextPercents: Record<string, string> = { ...percents };
    for (const variant of variants) {
      if (variant.purchasePrice === undefined) continue;
      nextSelected[variant.id] = true;
      nextPercents[variant.id] = String(value);
    }
    setSelected(nextSelected);
    setPercents(nextPercents);
  }

  function selectAll() {
    const next: Record<string, boolean> = {};
    for (const variant of variants) {
      if (variant.purchasePrice !== undefined) next[variant.id] = true;
    }
    setSelected(next);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionTitle
          title="Catálogo"
          subtitle="Productos, existencias, precios y categorías."
          right={<MenuButton />}
        />
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'catalog', label: 'Catálogo' },
            { value: 'pricing', label: 'Precios' },
          ]}
        />

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar producto, SKU o atributo…"
          placeholderTextColor={colors.textMuted}
          style={styles.search}
        />

        {tab === 'catalog' ? (
          <>
            <Button
              label="Nuevo producto"
              onPress={() => router.push('/product/edit')}
            />
            <View style={styles.quickRow}>
              <View style={styles.quickButton}>
                <Button
                  label="Categorías"
                  variant="secondary"
                  onPress={() => router.push('/category')}
                />
              </View>
              <View style={styles.quickButton}>
                <Button
                  label="Ideas de compra"
                  variant="secondary"
                  onPress={() => router.push('/purchase-ideas')}
                />
              </View>
            </View>
            {query.isLoading && !shop ? (
              <EmptyState title="Cargando inventario…" text="Un momento." />
            ) : variants.length ? (
              <>
                <ListTotal
                  label="Valor de inventario"
                  value={money(inventoryValue)}
                  note={`${inventoryUnits} ${inventoryUnits === 1 ? 'unidad' : 'unidades'} · a precio de venta`}
                />
                <View style={styles.list}>
                {variants.map((variant) => {
                  const available = variant.stock - reserved(shop!, variant.id);
                  return (
                    <Pressable
                      key={variant.id}
                      onPress={() =>
                        router.push({
                          pathname: '/product/edit',
                          params: { id: variant.id },
                        })
                      }>
                      <Card style={styles.card}>
                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.name}>{variant.name}</Text>
                            <Text style={styles.meta}>{variantLabel(variant)}</Text>
                            {variant.sku ? (
                              <Text style={styles.sku}>SKU {variant.sku}</Text>
                            ) : null}
                          </View>
                          <Text style={styles.price}>{money(variant.price)}</Text>
                        </View>
                        <View style={styles.stats}>
                          <Stat label="En tienda" value={String(variant.stock)} />
                          <Stat
                            label="Reservadas"
                            value={String(reserved(shop!, variant.id))}
                          />
                          <Stat
                            label="Disponibles"
                            value={String(available)}
                            tone={available > 0 ? colors.green : colors.amber}
                          />
                        </View>
                        {variant.minStock !== undefined &&
                        available <= variant.minStock ? (
                          <Badge label="Stock bajo" tone="amber" />
                        ) : null}
                      </Card>
                    </Pressable>
                  );
                })}
                </View>
              </>
            ) : (
              <EmptyState
                title={shop?.variants.length ? 'Sin coincidencias' : 'Tu catálogo empieza aquí'}
                text={
                  shop?.variants.length
                    ? 'Prueba con otro nombre, SKU o atributo.'
                    : 'Agrega tu primer producto con costo, margen y existencias.'
                }
                action={
                  <Button
                    label="Agregar producto"
                    onPress={() => router.push('/product/edit')}
                  />
                }
              />
            )}
          </>
        ) : (
          <PricingPanel
            shop={shop}
            variants={variants}
            selected={selected}
            selectedIds={selectedIds}
            percents={percents}
            bulk={bulk}
            mode={mode}
            rounding={rounding}
            onBulkChange={setBulk}
            onModeChange={setMode}
            onRoundingChange={setRounding}
            onToggle={toggle}
            onPercentChange={(id, value) =>
              setPercents((current) => ({ ...current, [id]: value }))
            }
            onApplyBulk={applyBulk}
            onSelectAll={selectAll}
            onClear={() => setSelected({})}
            onApply={() => applyPrices.mutate()}
            applying={applyPrices.isPending}
          />
        )}
      </ScrollView>
      <SellFab />
    </SafeAreaView>
  );
}

function PricingPanel({
  shop,
  variants,
  selected,
  selectedIds,
  percents,
  bulk,
  mode,
  rounding,
  onBulkChange,
  onModeChange,
  onRoundingChange,
  onToggle,
  onPercentChange,
  onApplyBulk,
  onSelectAll,
  onClear,
  onApply,
  applying,
}: {
  shop?: Shop;
  variants: NonNullable<Shop['variants']>;
  selected: Record<string, boolean>;
  selectedIds: string[];
  percents: Record<string, string>;
  bulk: string;
  mode: PriceMode;
  rounding: Rounding;
  onBulkChange: (value: string) => void;
  onModeChange: (value: PriceMode) => void;
  onRoundingChange: (value: Rounding) => void;
  onToggle: (id: string) => void;
  onPercentChange: (id: string, value: string) => void;
  onApplyBulk: () => void;
  onSelectAll: () => void;
  onClear: () => void;
  onApply: () => void;
  applying: boolean;
}) {
  if (!shop?.variants.length) {
    return (
      <EmptyState
        title="Sin productos para valorizar"
        text="Agrega productos con precio de compra para calcular su precio de venta."
      />
    );
  }

  return (
    <View style={styles.pricing}>
      <Card style={styles.pricingTop}>
        <Text style={styles.pricingTitle}>Margen rápido</Text>
        <Text style={styles.pricingHint}>
          Elige un porcentaje y márcalo para los productos filtrados.
        </Text>
        <View style={styles.bulkRow}>
          <TextInput
            value={bulk}
            onChangeText={onBulkChange}
            keyboardType="numbers-and-punctuation"
            style={[styles.search, styles.bulkInput]}
          />
          <Button label="Aplicar" variant="secondary" onPress={onApplyBulk} />
        </View>
        <View style={styles.chips}>
          {[10, 20, 30, 40, 50].map((value) => (
            <Chip
              key={value}
              label={`${value}%`}
              active={bulk === String(value)}
              onPress={() => onBulkChange(String(value))}
            />
          ))}
        </View>
        <Text style={styles.smallLabel}>Calcular como</Text>
        <Segmented
          value={mode}
          onChange={onModeChange}
          options={[
            { value: 'markup', label: 'Sobre costo' },
            { value: 'margin', label: 'Sobre venta' },
          ]}
        />
        <Text style={styles.smallLabel}>Redondeo</Text>
        <View style={styles.chips}>
          {[
            ['none', 'Exacto'],
            ['100', 'A 100'],
            ['500', 'A 500'],
            ['990', 'Termina en 990'],
          ].map(([value, label]) => (
            <Chip
              key={value}
              label={label}
              active={rounding === value}
              onPress={() => onRoundingChange(value as Rounding)}
            />
          ))}
        </View>
        <View style={styles.selectionRow}>
          <Pressable onPress={onSelectAll}>
            <Text style={styles.link}>Seleccionar todos</Text>
          </Pressable>
          <Pressable onPress={onClear}>
            <Text style={styles.link}>Limpiar</Text>
          </Pressable>
          <Text style={styles.count}>{selectedIds.length} seleccionados</Text>
        </View>
      </Card>

      {variants.map((variant) => {
        const cost = variant.purchasePrice;
        const value = percents[variant.id] ?? String(variant.profitPercent ?? '');
        let nextPrice: number | null = null;
        if (cost !== undefined && value.trim()) {
          try {
            nextPrice = salePrice(cost, Number(value), mode, rounding);
          } catch {
            nextPrice = null;
          }
        }
        const disabled = cost === undefined;
        return (
          <Card key={variant.id} style={[styles.card, disabled && styles.disabled]}>
            <View style={styles.row}>
              <Pressable
                onPress={() => onToggle(variant.id)}
                disabled={disabled}
                style={[
                  styles.check,
                  selected[variant.id] && styles.checkActive,
                  disabled && styles.checkDisabled,
                ]}>
                {selected[variant.id] ? <Check size={14} color={colors.white} /> : null}
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{variant.name}</Text>
                <Text style={styles.meta}>{variantLabel(variant)}</Text>
                <Text style={styles.sku}>
                  Costo {cost !== undefined ? money(cost) : 'sin registrar'} · Actual{' '}
                  {money(variant.price)}
                </Text>
              </View>
              <Tag size={18} color={colors.textMuted} />
            </View>
            {disabled ? (
              <Badge label="Registra el costo para calcular" tone="amber" />
            ) : (
              <View style={styles.priceRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.smallLabel}>Nuevo margen %</Text>
                  <TextInput
                    value={value}
                    onChangeText={(next) => onPercentChange(variant.id, next)}
                    keyboardType="numbers-and-punctuation"
                    style={styles.marginInput}
                  />
                </View>
                <View style={styles.nextBox}>
                  <Text style={styles.smallLabel}>Precio nuevo</Text>
                  <Text style={styles.nextPrice}>
                    {nextPrice === null ? '—' : money(nextPrice)}
                  </Text>
                </View>
              </View>
            )}
          </Card>
        );
      })}

      <Button
        label={
          applying
            ? 'Guardando…'
            : `Guardar precios (${selectedIds.length})`
        }
        loading={applying}
        disabled={!selectedIds.length}
        onPress={onApply}
      />
    </View>
  );
}

function Stat({
  label,
  value,
  tone = colors.text,
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color: tone }]}>{value}</Text>
    </View>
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
  list: { gap: spacing.sm },
  quickRow: { flexDirection: 'row', gap: spacing.sm },
  quickButton: { flex: 1 },
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  sku: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
  price: { fontSize: 15, fontWeight: '700', color: colors.text },
  stats: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  stat: { flex: 1, gap: 2 },
  statLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  statValue: { fontSize: 16, fontWeight: '700' },
  pricing: { gap: spacing.sm },
  pricingTop: { gap: spacing.sm },
  pricingTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  pricingHint: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  bulkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  bulkInput: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  smallLabel: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  selectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  link: { color: colors.primary, fontWeight: '600', fontSize: 13 },
  count: { marginLeft: 'auto', color: colors.textMuted, fontSize: 12 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkDisabled: { opacity: 0.4 },
  disabled: { opacity: 0.7 },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  marginInput: {
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
    marginTop: 4,
  },
  nextBox: { alignItems: 'flex-end', gap: 4 },
  nextPrice: { fontSize: 22, fontWeight: '800', color: colors.primaryDark },
});
