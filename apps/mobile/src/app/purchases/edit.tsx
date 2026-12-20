import { variantLabel, type Variant } from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Plus, Search, Trash2, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DateField, todayKey } from '@/components/DateField';
import { Button, Card, Chip, Field } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { colors, spacing } from '@/theme';

/**
 * Línea editable de la compra. `name` y `unitPrice` se cargan una sola vez
 * desde la compra (o desde el inventario al agregar el producto) y desde ese
 * momento quedan congelados: no se vuelven a leer del catálogo.
 */
type DraftItem = {
  variantId: string;
  name: string;
  quantity: string;
  unitPrice: string;
};

function itemsTotal(items: DraftItem[]): number {
  return items.reduce(
    (sum, item) =>
      sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0,
  );
}

export default function PurchaseEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayKey());
  const [supplierId, setSupplierId] = useState('');
  const [total, setTotal] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const loaded = useRef(false);

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop = query.data?.shop;
  const existing = shop?.purchases.find((purchase) => purchase.id === params.id);
  const suppliers = (shop?.suppliers ?? []).filter(
    (supplier) => supplier.active || supplier.id === existing?.supplierId,
  );

  useEffect(() => {
    if (!existing || loaded.current) return;
    loaded.current = true;
    setDescription(existing.description);
    setDate(existing.date);
    setSupplierId(existing.supplierId ?? '');
    setTotal(String(existing.total));
    setPaidAmount(String(existing.paidAmount));
    setNotes(existing.notes);
    setItems(
      (existing.items ?? []).map((item) => ({
        variantId: item.variantId,
        name: item.name,
        quantity: String(item.quantity),
        unitPrice: String(item.unitPrice),
      })),
    );
  }, [existing]);

  const selectedIds = useMemo(
    () => new Set(items.map((item) => item.variantId)),
    [items],
  );
  const pickerVariants = useMemo(() => {
    const term = pickerSearch.trim().toLocaleLowerCase();
    return (shop?.variants ?? [])
      .filter((variant) => variant.active && !selectedIds.has(variant.id))
      .filter((variant) => {
        if (!term) return true;
        return `${variantLabel(variant)} ${variant.sku ?? ''}`
          .toLocaleLowerCase()
          .includes(term);
      })
      .sort((a, b) => variantLabel(a).localeCompare(variantLabel(b)));
  }, [pickerSearch, selectedIds, shop?.variants]);

  const itemsSum = itemsTotal(items);

  function addProduct(variant: Variant) {
    if (selectedIds.has(variant.id)) return;
    const next: DraftItem[] = [
      ...items,
      {
        variantId: variant.id,
        name: variantLabel(variant),
        quantity: '1',
        unitPrice:
          variant.purchasePrice !== undefined ? String(variant.purchasePrice) : '',
      },
    ];
    setItems(next);
    setTotal(String(itemsTotal(next)));
    setPickerOpen(false);
    setPickerSearch('');
  }

  function updateItem(variantId: string, patch: Partial<DraftItem>) {
    const next = items.map((item) =>
      item.variantId === variantId ? { ...item, ...patch } : item,
    );
    setItems(next);
    if (next.length) setTotal(String(itemsTotal(next)));
  }

  function removeItem(variantId: string) {
    const next = items.filter((item) => item.variantId !== variantId);
    setItems(next);
    if (next.length) setTotal(String(itemsTotal(next)));
  }

  const totalValue = Number(total.replace(/\D/g, '')) || 0;
  const hasPaid = paidAmount.trim() !== '';
  const paidValue = hasPaid
    ? Number(paidAmount.replace(/\D/g, '')) || 0
    : totalValue;

  const save = useMutation({
    mutationFn: () => {
      if (!description.trim()) throw new Error('Escribe qué compraste.');
      if (!date) throw new Error('Elige la fecha de la compra.');
      for (const item of items) {
        const quantity = Number(item.quantity);
        if (!Number.isInteger(quantity) || quantity < 1) {
          throw new Error(`Indica una cantidad válida para ${item.name}.`);
        }
        const unitPrice = Number(item.unitPrice);
        if (!Number.isInteger(unitPrice) || unitPrice < 1) {
          throw new Error(`Ingresa el precio unitario de ${item.name}.`);
        }
      }
      if (totalValue < 1) throw new Error('Ingresa un monto total mayor que cero.');
      if (hasPaid && paidValue > totalValue) {
        throw new Error('El monto pagado no puede superar el total.');
      }
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'purchase.save',
        payload: {
          ...(existing ? { purchaseId: existing.id } : {}),
          description: description.trim(),
          date,
          ...(supplierId ? { supplierId } : {}),
          total: totalValue,
          paidAmount: paidValue,
          notes: notes.trim(),
          items: items.map((item) => ({
            variantId: item.variantId,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
          })),
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar la compra',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  const remove = useMutation({
    mutationFn: () => {
      if (!existing) throw new Error('La compra no existe.');
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'purchase.remove',
        payload: { purchaseId: existing.id },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos eliminar la compra',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  function confirmRemove() {
    Alert.alert(
      'Eliminar compra',
      `¿Eliminar "${existing?.description ?? ''}"? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => remove.mutate(),
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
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
              {existing ? 'Editar compra' : 'Registrar compra'}
            </Text>
            <Text style={styles.subtitle}>
              Guarda el proveedor, qué compraste y cuánto pagaste. El precio de
              cada producto queda fijo en esta compra.
            </Text>
          </View>

          <Card style={styles.section}>
            <Field
              label="¿Qué compraste?"
              value={description}
              onChangeText={setDescription}
              placeholder="Ej: 100 bolsas kraft medianas con asa"
              multiline
              inputStyle={styles.descriptionInput}
            />
            <DateField label="Fecha de compra" value={date} onChange={setDate} />
            <Field
              label="Monto total"
              value={total}
              onChangeText={(value) => setTotal(value.replace(/\D/g, ''))}
              placeholder="45000"
              keyboardType="number-pad"
              hint={
                items.length
                  ? `Productos: ${money(itemsSum)}${totalValue !== itemsSum ? ` · Total escrito: ${money(totalValue)}` : ''}`
                  : totalValue > 0
                    ? `= ${money(totalValue)}`
                    : undefined
              }
            />
            <Field
              label="Monto pagado (opcional)"
              value={paidAmount}
              onChangeText={(value) => setPaidAmount(value.replace(/\D/g, ''))}
              placeholder={totalValue > 0 ? String(totalValue) : '45000'}
              keyboardType="number-pad"
              hint={
                hasPaid
                  ? `Pagado ${money(paidValue)} · Pendiente ${money(
                      Math.max(0, totalValue - paidValue),
                    )}`
                  : 'Déjalo vacío si pagaste el total.'
              }
            />
            <Field
              label="Notas (opcional)"
              value={notes}
              onChangeText={setNotes}
              placeholder="Boleta, número de pedido, condiciones…"
              multiline
              inputStyle={styles.notesInput}
            />
          </Card>

          <Card style={styles.section}>
            <Text style={styles.sectionHeading}>Productos comprados (opcional)</Text>
            <Text style={styles.hint}>
              Al agregar un producto se usa su costo actual como precio unitario.
              Desde ese momento el precio queda congelado: si después varía en
              inventario, la compra mantiene el precio registrado.
            </Text>
            {items.length ? (
              <View style={styles.itemsList}>
                {items.map((item) => {
                  const quantity = Number(item.quantity) || 0;
                  const unitPrice = Number(item.unitPrice) || 0;
                  return (
                    <View key={item.variantId} style={styles.itemCard}>
                      <View style={styles.itemTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName}>{item.name}</Text>
                          <Text style={styles.itemSnapshot}>
                            Precio registrado en la compra
                          </Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Quitar ${item.name}`}
                          hitSlop={8}
                          onPress={() => removeItem(item.variantId)}>
                          <Trash2 size={16} color={colors.red} />
                        </Pressable>
                      </View>
                      <View style={styles.itemFields}>
                        <View style={{ flex: 0.8 }}>
                          <Field
                            label="Cantidad"
                            value={item.quantity}
                            onChangeText={(value) =>
                              updateItem(item.variantId, {
                                quantity: value.replace(/\D/g, ''),
                              })
                            }
                            keyboardType="number-pad"
                            placeholder="1"
                          />
                        </View>
                        <View style={{ flex: 1.2 }}>
                          <Field
                            label="Precio unitario"
                            value={item.unitPrice}
                            onChangeText={(value) =>
                              updateItem(item.variantId, {
                                unitPrice: value.replace(/\D/g, ''),
                              })
                            }
                            keyboardType="number-pad"
                            placeholder="400"
                          />
                        </View>
                      </View>
                      <Text style={styles.itemSubtotal}>
                        Subtotal: {money(quantity * unitPrice)}
                      </Text>
                    </View>
                  );
                })}
                <View style={styles.itemsTotalRow}>
                  <Text style={styles.itemsTotalLabel}>Suma de productos</Text>
                  <Text style={styles.itemsTotalValue}>{money(itemsSum)}</Text>
                </View>
              </View>
            ) : null}
            <Button
              label={items.length ? 'Agregar otro producto' : 'Agregar producto del inventario'}
              variant="secondary"
              onPress={() => setPickerOpen(true)}
            />
          </Card>

          <Card style={styles.section}>
            <Text style={styles.smallLabel}>Proveedor</Text>
            <View style={styles.chips}>
              <Chip
                label="Sin proveedor"
                active={!supplierId}
                onPress={() => setSupplierId('')}
              />
              {suppliers.map((supplier) => (
                <Chip
                  key={supplier.id}
                  label={supplier.name}
                  active={supplierId === supplier.id}
                  onPress={() => setSupplierId(supplier.id)}
                />
              ))}
            </View>
            {suppliers.length === 0 ? (
              <View style={styles.noSuppliers}>
                <Text style={styles.hint}>
                  Aún no tienes proveedores activos. Puedes registrar uno para
                  asociarlo a tus compras.
                </Text>
                <Button
                  label="Nuevo proveedor"
                  variant="secondary"
                  onPress={() => router.push('/supplier/edit')}
                />
              </View>
            ) : null}
          </Card>

          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar compra'}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />
          {existing ? (
            <Button
              label={remove.isPending ? 'Eliminando…' : 'Eliminar compra'}
              variant="danger"
              loading={remove.isPending}
              onPress={confirmRemove}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Agregar producto</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                hitSlop={8}
                onPress={() => setPickerOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </Pressable>
            </View>
            <View style={styles.searchBox}>
              <Search size={16} color={colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                value={pickerSearch}
                onChangeText={setPickerSearch}
                placeholder="Buscar por nombre o SKU…"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
              />
            </View>
            <ScrollView
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled">
              {pickerVariants.length ? (
                pickerVariants.map((variant) => (
                  <Pressable
                    key={variant.id}
                    accessibilityRole="button"
                    style={styles.pickerRow}
                    onPress={() => addProduct(variant)}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerName}>{variantLabel(variant)}</Text>
                      <Text style={styles.pickerMeta}>
                        {variant.sku ? `${variant.sku} · ` : ''}
                        Costo actual{' '}
                        {variant.purchasePrice !== undefined
                          ? money(variant.purchasePrice)
                          : 'sin registrar'}{' '}
                        · Stock {variant.stock}
                      </Text>
                    </View>
                    <Plus size={18} color={colors.primary} />
                  </Pressable>
                ))
              ) : (
                <Text style={styles.hint}>
                  {shop?.variants.some((variant) => variant.active)
                    ? 'No hay más productos activos que coincidan con la búsqueda.'
                    : 'No tienes productos activos en el inventario. Créalos primero desde Productos.'}
                </Text>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  header: { gap: spacing.xs },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  heading: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  section: { gap: spacing.xs },
  descriptionInput: { minHeight: 64, textAlignVertical: 'top', paddingTop: spacing.sm },
  notesInput: { minHeight: 80, textAlignVertical: 'top', paddingTop: spacing.sm },
  smallLabel: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 },
  sectionHeading: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  noSuppliers: { gap: spacing.sm, marginTop: spacing.sm },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  itemsList: { gap: spacing.sm, marginTop: spacing.xs, marginBottom: spacing.xs },
  itemCard: {
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
  },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  itemName: { fontSize: 14, fontWeight: '700', color: colors.text },
  itemSnapshot: { fontSize: 11, color: colors.green, marginTop: 2 },
  itemFields: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  itemSubtotal: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    textAlign: 'right',
  },
  itemsTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.xs,
  },
  itemsTotalLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  itemsTotalValue: { fontSize: 15, fontWeight: '800', color: colors.text },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: spacing.lg,
    gap: spacing.md,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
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
  pickerList: { maxHeight: 360 },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  pickerName: { fontSize: 14, fontWeight: '600', color: colors.text },
  pickerMeta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
