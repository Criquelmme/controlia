import { salePrice, type PriceMode } from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Plus, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip, Field, Segmented } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { colors, spacing } from '@/theme';

type Attr = { name: string; value: string };

type Form = {
  name: string;
  categoryId: string;
  supplierId: string;
  sku: string;
  barcode: string;
  unit: string;
  purchasePrice: string;
  profitPercent: string;
  priceMode: PriceMode;
  stock: string;
  minStock: string;
  attributes: Attr[];
};

const emptyForm: Form = {
  name: '',
  categoryId: '',
  supplierId: '',
  sku: '',
  barcode: '',
  unit: 'unit',
  purchasePrice: '',
  profitPercent: '',
  priceMode: 'markup',
  stock: '0',
  minStock: '',
  attributes: [],
};

export default function ProductEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [form, setForm] = useState<Form>(emptyForm);

  const shopQuery = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop = shopQuery.data?.shop;
  const existing = shop?.variants.find((variant) => variant.id === id);
  const categories = (shop?.categories ?? []).filter((category) => category.active);
  const suppliers = (shop?.suppliers ?? []).filter((supplier) => supplier.active);

  useEffect(() => {
    if (!existing) return;
    setForm({
      name: existing.name,
      categoryId: existing.categoryId ?? '',
      supplierId: existing.supplierId ?? '',
      sku: existing.sku ?? '',
      barcode: existing.barcode ?? '',
      unit: existing.unit ?? 'unit',
      purchasePrice: existing.purchasePrice !== undefined ? String(existing.purchasePrice) : '',
      profitPercent:
        existing.profitPercent !== undefined ? String(existing.profitPercent) : '',
      priceMode: existing.priceMode ?? 'markup',
      stock: String(existing.stock),
      minStock: existing.minStock !== undefined ? String(existing.minStock) : '',
      attributes:
        existing.attributes?.length
          ? existing.attributes
          : [
              ...(existing.size ? [{ name: 'Talla', value: existing.size }] : []),
              ...(existing.color ? [{ name: 'Color', value: existing.color }] : []),
            ],
    });
  }, [existing?.id]);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function selectCategory(categoryId: string) {
    const category = categories.find((item) => item.id === categoryId);
    setForm((current) => {
      const names = category?.attributes ?? [];
      const byName = new Map(current.attributes.map((attr) => [attr.name, attr.value]));
      return {
        ...current,
        categoryId,
        attributes: names.length
          ? names.map((name) => ({ name, value: byName.get(name) ?? '' }))
          : current.attributes,
      };
    });
  }

  function setAttribute(index: number, key: keyof Attr, value: string) {
    setForm((current) => ({
      ...current,
      attributes: current.attributes.map((attr, position) =>
        position === index ? { ...attr, [key]: value } : attr,
      ),
    }));
  }

  const cost = Number(form.purchasePrice);
  const profit = Number(form.profitPercent);
  let preview: number | null = null;
  if (form.purchasePrice.trim() && form.profitPercent.trim() && cost > 0) {
    try {
      preview = salePrice(cost, profit, form.priceMode, 'none');
    } catch {
      preview = null;
    }
  }

  const save = useMutation({
    mutationFn: () => {
      if (!form.name.trim()) throw new Error('Ingresa el nombre del producto.');
      if (!cost || cost <= 0) throw new Error('Ingresa el precio de compra.');
      if (!form.profitPercent.trim()) throw new Error('Ingresa el porcentaje de ganancia.');
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'variant.save',
        payload: {
          ...(existing ? { variantId: existing.id } : {}),
          name: form.name,
          categoryId: form.categoryId,
          supplierId: form.supplierId,
          sku: form.sku,
          barcode: form.barcode,
          unit: form.unit,
          purchasePrice: cost,
          profitPercent: profit,
          priceMode: form.priceMode,
          ...(existing
            ? {}
            : { stock: form.stock.trim() ? Number(form.stock) : 0 }),
          minStock: form.minStock.trim() ? Number(form.minStock) : undefined,
          attributes: form.attributes
            .filter((attr) => attr.name.trim() && attr.value.trim())
            .map((attr) => ({ name: attr.name.trim(), value: attr.value.trim() })),
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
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
            <Text style={styles.heading}>
              {existing ? 'Editar producto' : 'Nuevo producto'}
            </Text>
          </View>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Producto</Text>
            <Field
              label="Nombre"
              value={form.name}
              onChangeText={(value) => set('name', value)}
              placeholder="Polera de algodón"
              autoCapitalize="words"
            />
            <Field
              label="SKU"
              value={form.sku}
              onChangeText={(value) => set('sku', value)}
              placeholder="POL-M-AZ"
            />
            <Field
              label="Código de barras"
              value={form.barcode}
              onChangeText={(value) => set('barcode', value)}
              keyboardType="number-pad"
            />
            <Text style={styles.fieldLabel}>Categoría</Text>
            <View style={styles.chips}>
              <Chip
                label="Sin categoría"
                active={!form.categoryId}
                onPress={() => set('categoryId', '')}
              />
              {categories.map((category) => (
                <Chip
                  key={category.id}
                  label={category.name}
                  active={form.categoryId === category.id}
                  onPress={() => selectCategory(category.id)}
                />
              ))}
            </View>
            {categories.length === 0 ? (
              <Text style={styles.hint}>
                Aún no hay categorías. Puedes crear productos sin categoría.
              </Text>
            ) : null}
          </Card>

          <Card style={styles.section}>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Atributos</Text>
              <Pressable
                style={styles.smallAction}
                onPress={() =>
                  set('attributes', [...form.attributes, { name: '', value: '' }])
                }>
                <Plus size={14} color={colors.primary} />
                <Text style={styles.smallActionText}>Agregar</Text>
              </Pressable>
            </View>
            {form.attributes.length ? (
              form.attributes.map((attr, index) => (
                <View key={index} style={styles.attrRow}>
                  <View style={{ flex: 0.8 }}>
                    <Field
                      label="Nombre"
                      value={attr.name}
                      onChangeText={(value) => setAttribute(index, 'name', value)}
                      placeholder="Talla"
                    />
                  </View>
                  <View style={{ flex: 1.2 }}>
                    <Field
                      label="Valor"
                      value={attr.value}
                      onChangeText={(value) => setAttribute(index, 'value', value)}
                      placeholder="M"
                    />
                  </View>
                  <Pressable
                    style={styles.remove}
                    onPress={() =>
                      set(
                        'attributes',
                        form.attributes.filter((_, position) => position !== index),
                      )
                    }>
                    <Trash2 size={16} color={colors.red} />
                  </Pressable>
                </View>
              ))
            ) : (
              <Text style={styles.hint}>
                Sin atributos: sirve para productos únicos. Agrega talla, color,
                formato, voltaje, etc.
              </Text>
            )}
          </Card>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Precio</Text>
            <Field
              label="Precio de compra (CLP)"
              value={form.purchasePrice}
              onChangeText={(value) => set('purchasePrice', value)}
              keyboardType="number-pad"
              placeholder="10000"
            />
            <Field
              label={form.priceMode === 'markup' ? '% de ganancia sobre costo' : '% de margen sobre venta'}
              value={form.profitPercent}
              onChangeText={(value) => set('profitPercent', value)}
              keyboardType="numbers-and-punctuation"
              placeholder="30"
            />
            <Segmented
              value={form.priceMode}
              onChange={(value) => set('priceMode', value)}
              options={[
                { value: 'markup', label: 'Sobre costo' },
                { value: 'margin', label: 'Sobre venta' },
              ]}
            />
            <View style={styles.preview}>
              <Text style={styles.previewLabel}>Precio de venta calculado</Text>
              <Text style={styles.previewValue}>
                {preview === null ? 'Ingresa costo y margen' : money(preview)}
              </Text>
            </View>
          </Card>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Inventario</Text>
            <Field
              label="Stock mínimo"
              value={form.minStock}
              onChangeText={(value) => set('minStock', value)}
              keyboardType="number-pad"
              placeholder="3"
            />
            {!existing ? (
              <Field
                label="Unidades iniciales"
                value={form.stock}
                onChangeText={(value) => set('stock', value)}
                keyboardType="number-pad"
              />
            ) : (
              <Text style={styles.hint}>
                El stock se ajusta desde la ficha del producto para dejar historial.
              </Text>
            )}
            <Text style={styles.fieldLabel}>Unidad</Text>
            <View style={styles.chips}>
              {[
                ['unit', 'Unidad'],
                ['kg', 'Kilogramo'],
                ['l', 'Litro'],
                ['m', 'Metro'],
              ].map(([value, label]) => (
                <Chip
                  key={value}
                  label={label}
                  active={form.unit === value}
                  onPress={() => set('unit', value)}
                />
              ))}
            </View>
          </Card>

          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar producto'}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />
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
  heading: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.6,
  },
  section: { gap: 2 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 6,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  smallAction: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 8 },
  smallActionText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  attrRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  remove: { paddingBottom: 16, paddingHorizontal: 4 },
  preview: {
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    padding: spacing.md,
    marginTop: spacing.xs,
  },
  previewLabel: { fontSize: 12, color: colors.primaryDark, fontWeight: '600' },
  previewValue: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primaryDark,
    marginTop: 2,
  },
});
