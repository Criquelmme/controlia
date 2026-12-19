import { nextSku, salePrice, type PriceMode, type Rounding } from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Plus, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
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
import {
  activeOwnerId,
  assistantScan,
  getShop,
  sendCommand,
  type ScanResult,
  type ShopResponse,
} from '@/lib/api';
import { loadAssistantConfig } from '@/lib/assistant';
import { useAuth } from '@/lib/auth';
import { formatDateTime, money } from '@/lib/format';
import { listPhotos, updatePhotoEntity } from '@/lib/local-shop';
import { capturePhoto, type CapturedPhoto, type PhotoSource } from '@/lib/scan';
import { hasEntitlement, syncPhotos } from '@/lib/sync';
import { colors, spacing } from '@/theme';

/** `key` es solo de la UI: da identidad estable a cada fila al borrar/editar. */
type Attr = { key: string; name: string; value: string };

/** Lo que devuelve el asistente al detectar campos: sin identidad de UI. */
type ScannedAttr = { name: string; value: string };

type ProductScanFields = {
  name?: string;
  category?: string;
  sku?: string;
  barcode?: string;
  unit?: string;
  purchasePrice?: number;
  suggestedPrice?: number;
  attributes?: ScannedAttr[];
};

function newAttr(name = '', value = ''): Attr {
  return { key: Crypto.randomUUID(), name, value };
}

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
  priceInput: 'formula' | 'direct';
  salePriceInput: string;
  rounding: Rounding;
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
  priceInput: 'formula',
  salePriceInput: '',
  rounding: 'none',
  stock: '0',
  minStock: '',
  attributes: [],
};

/** Montos y cantidades enteras (CLP, unidades): solo dígitos. */
function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, '');
}

/** Porcentajes: normaliza coma a punto y permite un decimal. */
function decimalOnly(value: string): string {
  const normalized = value.replace(',', '.').replace(/[^\d.]/g, '');
  const [whole, ...rest] = normalized.split('.');
  return rest.length ? `${whole}.${rest.join('').slice(0, 1)}` : whole;
}

/** Ajuste de stock: entero con signo opcional. */
function signedInteger(value: string): string {
  const negative = value.trim().startsWith('-');
  return `${negative ? '-' : ''}${digitsOnly(value)}`;
}

export default function ProductEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [form, setForm] = useState<Form>(emptyForm);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [pendingPhotoId, setPendingPhotoId] = useState<string | null>(null);
  const [stockDelta, setStockDelta] = useState('');

  const shopQuery = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop = shopQuery.data?.shop;
  const existing = shop?.variants.find((variant) => variant.id === id);
  const categories = (shop?.categories ?? []).filter((category) => category.active);
  const suppliers = (shop?.suppliers ?? []).filter((supplier) => supplier.active);

  const priceHistory = useMemo(() => {
    if (!id) return [];
    return (shop?.priceChanges ?? [])
      .flatMap((change) =>
        change.items
          .filter((item) => item.variantId === id)
          .map((item) => ({
            key: `${change.id}-${item.variantId}`,
            at: change.at,
            mode: change.mode,
            rounding: change.rounding,
            fromPrice: item.fromPrice,
            toPrice: item.toPrice,
            toPercent: item.toPercent,
          })),
      )
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 8);
  }, [shop?.priceChanges, id]);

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
      priceInput:
        existing.purchasePrice !== undefined && existing.profitPercent !== undefined
          ? 'formula'
          : 'direct',
      salePriceInput: String(existing.price),
      rounding: 'none',
      stock: String(existing.stock),
      minStock: existing.minStock !== undefined ? String(existing.minStock) : '',
      attributes:
        existing.attributes?.length
          ? existing.attributes.map((attr) => newAttr(attr.name, attr.value))
          : [
              ...(existing.size ? [newAttr('Talla', existing.size)] : []),
              ...(existing.color ? [newAttr('Color', existing.color)] : []),
            ],
    });
  }, [existing?.id]);

  // Muestra la última foto guardada de este producto (si existe).
  useEffect(() => {
    if (!id) return;
    const owner = activeOwnerId() ?? session?.user.id ?? '';
    const saved = listPhotos(owner, 'product', id)[0];
    if (!saved) return;
    setPhotoUri(
      saved.localUri ??
        (saved.base64 ? `data:${saved.mime};base64,${saved.base64}` : null),
    );
  }, [id, session?.user.id]);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function selectCategory(categoryId: string) {
    const category = categories.find((item) => item.id === categoryId);
    setForm((current) => {
      const names = category?.attributes ?? [];
      const byName = new Map(current.attributes.map((attr) => [attr.name, attr]));
      return {
        ...current,
        categoryId,
        attributes: names.length
          ? names.map(
              (name) => byName.get(name) ?? newAttr(name),
            )
          : current.attributes,
      };
    });
  }

  function setAttribute(key: string, field: 'name' | 'value', value: string) {
    setForm((current) => ({
      ...current,
      attributes: current.attributes.map((attr) =>
        attr.key === key ? { ...attr, [field]: value } : attr,
      ),
    }));
  }

  const scan = useMutation({
    mutationFn: async ({
      image,
      config,
    }: {
      image: string;
      config: NonNullable<Awaited<ReturnType<typeof loadAssistantConfig>>>;
    }) =>
      assistantScan(
        token,
        config.key,
        config.provider,
        config.model,
        'product',
        image,
      ),
    onSuccess: (result) => {
      if (result) confirmScan(result);
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos leer la foto',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  async function startScan(source: PhotoSource) {
    // 1) Capturar la foto y guardarla localmente SIEMPRE (archivo + base64),
    //    sin depender de licencia ni de que la IA funcione.
    let photo: CapturedPhoto | null = null;
    try {
      photo = await capturePhoto(
        source,
        'product',
        activeOwnerId() ?? session?.user.id ?? '',
        id ?? null,
      );
    } catch (error) {
      Alert.alert(
        'No pudimos leer la foto',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
      return;
    }
    if (!photo) return;

    // Mostrar la foto recién tomada en la misma vista.
    setPhotoUri(
      photo.localUri ??
        `data:${photo.mimeType};base64,${photo.base64}`,
    );
    setPendingPhotoId(photo.id);

    // Sincronizar la foto al servidor SOLO con licencia activa (no bloquea).
    void syncPhotos(token, activeOwnerId() ?? session?.user.id ?? '');

    // 2) Escaneo con IA: requiere licencia activa + API key. No bloquea lo guardado.
    if (!(await hasEntitlement(token))) {
      Alert.alert(
        'Requiere licencia',
        'La IA requiere una licencia activa. Actívala en Menú → Licencia y cuenta. La foto ya quedó guardada localmente.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Ver licencia', onPress: () => router.push('/more') },
        ],
      );
      return;
    }
    const config = await loadAssistantConfig();
    if (!config?.key) {
      Alert.alert(
        'Falta configurar la IA',
        'Configura proveedor, modelo y API key en la pantalla Asistente. La foto ya quedó guardada localmente.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Ir a Asistente', onPress: () => router.push('/assistant') },
        ],
      );
      return;
    }
    scan.mutate({ image: photo.dataUrl, config });
  }

  function confirmScan(result: ScanResult) {
    const fields = result.fields as ProductScanFields;
    const text = result.visibleText
      ? `\n\nTexto leído: ${result.visibleText.slice(0, 200)}`
      : '';
    const price = fields.suggestedPrice
      ? `\n\nPrecio de venta (abajo en la etiqueta): ${money(fields.suggestedPrice)}. Se dejará como precio de venta.`
      : '';
    Alert.alert(
      '¿Es este producto?',
      `${result.summary}${text}${price}\n\nSe completarán solo los campos vacíos. Revisa costo y margen antes de guardar.`,
      [
        { text: 'No', style: 'cancel' },
        { text: 'Sí, completar', onPress: () => applyScan(fields) },
      ],
    );
  }

  function applyScan(fields: ProductScanFields) {
    const normalize = (value: string) =>
      value.trim().toLocaleLowerCase();
    const category = fields.category
      ? categories.find((item) => normalize(item.name) === normalize(fields.category!))
      : undefined;

    setForm((current) => {
      const merge = (value: string, detected?: string) =>
        value.trim() ? value : (detected ?? '');
      const detected = (fields.attributes ?? []).filter(
        (attr) => attr.name?.trim() && attr.value?.trim(),
      );
      const hasAttributes = current.attributes.some(
        (attr) => attr.name.trim() && attr.value.trim(),
      );
      let attributes = current.attributes;
      if (!hasAttributes && detected.length) {
        attributes = category?.attributes.length
          ? category.attributes.map((name) =>
              newAttr(
                name,
                detected.find((attr) => normalize(attr.name) === normalize(name))?.value ??
                  '',
              ),
            )
          : detected.map((attr) => newAttr(attr.name, attr.value));
      } else if (!hasAttributes && category?.attributes.length) {
        attributes = category.attributes.map((name) => newAttr(name));
      }

      return {
        ...current,
        name: merge(current.name, fields.name),
        sku: merge(current.sku, fields.sku),
        barcode: merge(current.barcode, fields.barcode),
        unit: existing ? current.unit : (fields.unit || current.unit),
        purchasePrice: merge(
          current.purchasePrice,
          fields.purchasePrice ? String(fields.purchasePrice) : undefined,
        ),
        // El precio de la etiqueta (abajo) es el precio de VENTA: lo dejamos
        // como precio directo para que quede listo al guardar.
        ...(fields.suggestedPrice && !current.salePriceInput.trim()
          ? { priceInput: 'direct' as const, salePriceInput: String(fields.suggestedPrice) }
          : {}),
        categoryId: current.categoryId || category?.id || '',
        attributes,
      };
    });
  }

  const cost = Number(form.purchasePrice);
  const profit = Number(form.profitPercent);
  const directPrice = Number(form.salePriceInput);
  let preview: number | null = null;
  if (form.priceInput === 'direct') {
    preview =
      form.salePriceInput.trim() && Number.isFinite(directPrice) && directPrice > 0
        ? Math.round(directPrice)
        : null;
  } else if (form.purchasePrice.trim() && form.profitPercent.trim() && cost > 0) {
    try {
      preview = salePrice(cost, profit, form.priceMode, form.rounding);
    } catch {
      preview = null;
    }
  }
  const gain = preview !== null && cost > 0 && preview > cost ? preview - cost : null;
  const gainPercent = gain !== null && preview ? (gain / preview) * 100 : null;

  const adjustStock = useMutation({
    mutationFn: () => {
      if (!existing) throw new Error('Guarda el producto antes de ajustar stock.');
      const delta = Number(stockDelta);
      if (!Number.isInteger(delta) || delta === 0) {
        throw new Error('Ingresa una cantidad entera distinta de cero (puede ser negativa).');
      }
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'stock.adjust',
        payload: {
          variantId: existing.id,
          delta,
          reason: 'Ajuste manual',
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      setStockDelta('');
      const updated = data.shop.variants.find((variant) => variant.id === existing?.id);
      Alert.alert(
        'Stock actualizado',
        `Ahora hay ${updated?.stock ?? 0} unidades en tienda.`,
      );
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos ajustar el stock',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!form.name.trim()) throw new Error('Ingresa el nombre del producto.');
      if (form.priceInput === 'formula') {
        if (!cost || cost <= 0) throw new Error('Ingresa el precio de compra.');
        if (!form.profitPercent.trim()) throw new Error('Ingresa el porcentaje de ganancia.');
      } else if (!form.salePriceInput.trim() || !Number.isFinite(directPrice) || directPrice <= 0) {
        throw new Error('Ingresa el precio de venta.');
      }
      const beforeIds = new Set((shop?.variants ?? []).map((variant) => variant.id));
      const result = await sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'variant.save',
        payload: {
          ...(existing ? { variantId: existing.id } : {}),
          name: form.name,
          categoryId: form.categoryId,
          supplierId: form.supplierId,
          sku: form.sku.trim() || undefined,
          barcode: form.barcode,
          unit: form.unit,
          ...(form.priceInput === 'direct'
            ? {
                priceSource: 'direct',
                price: Math.round(directPrice),
                ...(form.purchasePrice.trim() && cost > 0
                  ? {
                      purchasePrice: cost,
                      ...(Math.round(directPrice) > cost
                        ? {
                            profitPercent:
                              Math.round(
                                ((Math.round(directPrice) - cost) / cost) * 1000,
                              ) / 10,
                            priceMode: 'markup' as PriceMode,
                          }
                        : {}),
                    }
                  : {}),
              }
            : {
                purchasePrice: cost,
                profitPercent: profit,
                priceMode: form.priceMode,
                rounding: form.rounding,
              }),
          ...(existing
            ? {}
            : { stock: form.stock.trim() ? Number(form.stock) : 0 }),
          minStock: form.minStock.trim() ? Number(form.minStock) : undefined,
          attributes: form.attributes
            .filter((attr) => attr.name.trim() && attr.value.trim())
            .map((attr) => ({ name: attr.name.trim(), value: attr.value.trim() })),
        },
      });
      const created = existing
        ? undefined
        : result.shop.variants.find((variant) => !beforeIds.has(variant.id));
      return { result, createdId: created?.id ?? null };
    },
    onSuccess: ({ result, createdId }) => {
      // Vincula la foto tomada antes de guardar con el producto recién creado.
      if (createdId && pendingPhotoId) {
        updatePhotoEntity(pendingPhotoId, createdId);
        setPendingPhotoId(null);
      }
      queryClient.setQueryData(['shop', session?.user.id], result);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding">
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
            <Text style={styles.sectionTitle}>Escanear con IA</Text>
            <Text style={styles.hint}>
              Fotografía el producto, su empaque o la etiqueta de precio. Primero se
              lee el texto visible y, si no alcanza, se interpreta la imagen.
            </Text>
            {photoUri ? (
              <Image
                source={{ uri: photoUri }}
                style={styles.photo}
                resizeMode="cover"
                accessibilityLabel="Foto del producto"
              />
            ) : null}
            <View style={styles.scanActions}>
              <Button
                label={scan.isPending ? 'Leyendo foto…' : 'Tomar foto'}
                variant="secondary"
                loading={scan.isPending}
                onPress={() => void startScan('camera')}
              />
              <Button
                label="Elegir imagen"
                variant="ghost"
                disabled={scan.isPending}
                onPress={() => void startScan('library')}
              />
            </View>
          </Card>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Producto</Text>
            <Field
              label="Nombre"
              value={form.name}
              onChangeText={(value) => set('name', value)}
              placeholder="Polera de algodón"
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="next"
            />
            <Field
              label="SKU"
              value={form.sku}
              onChangeText={(value) => set('sku', value)}
              placeholder={
                existing ? 'Sin SKU' : `Automático: ${shop ? nextSku(shop) : 'SKU-0001'}`
              }
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="off"
            />
            <Text style={styles.hint}>
              Déjalo vacío y se asigna el siguiente SKU automáticamente.
            </Text>
            <Field
              label="Código de barras"
              value={form.barcode}
              onChangeText={(value) => set('barcode', value)}
              keyboardType="number-pad"
              autoComplete="off"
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
                  set('attributes', [...form.attributes, newAttr()])
                }>
                <Plus size={14} color={colors.primary} />
                <Text style={styles.smallActionText}>Agregar</Text>
              </Pressable>
            </View>
            {form.attributes.length ? (
              form.attributes.map((attr) => (
                <View key={attr.key} style={styles.attrRow}>
                  <View style={{ flex: 0.8 }}>
                    <Field
                      label="Nombre"
                      value={attr.name}
                      onChangeText={(value) => setAttribute(attr.key, 'name', value)}
                      placeholder="Talla"
                      autoCapitalize="words"
                    />
                  </View>
                  <View style={{ flex: 1.2 }}>
                    <Field
                      label="Valor"
                      value={attr.value}
                      onChangeText={(value) => setAttribute(attr.key, 'value', value)}
                      placeholder="M"
                      autoCapitalize="words"
                    />
                  </View>
                  <Pressable
                    style={styles.remove}
                    onPress={() =>
                      set(
                        'attributes',
                        form.attributes.filter((item) => item.key !== attr.key),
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
            <Segmented
              value={form.priceInput}
              onChange={(value) => set('priceInput', value)}
              options={[
                { value: 'formula', label: 'Costo + %' },
                { value: 'direct', label: 'Precio directo' },
              ]}
            />
            <Field
              label={
                form.priceInput === 'direct'
                  ? 'Precio de compra (opcional, CLP)'
                  : 'Precio de compra (CLP)'
              }
              value={form.purchasePrice}
              onChangeText={(value) => set('purchasePrice', digitsOnly(value))}
              keyboardType="number-pad"
              placeholder="10000"
            />
            {form.priceInput === 'formula' ? (
              <>
                <Field
                  label={
                    form.priceMode === 'markup'
                      ? '% de ganancia sobre costo'
                      : '% de margen sobre venta'
                  }
                  value={form.profitPercent}
                  onChangeText={(value) => set('profitPercent', decimalOnly(value))}
                  keyboardType="decimal-pad"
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
                <Text style={styles.fieldLabel}>Redondeo</Text>
                <Segmented
                  value={form.rounding}
                  onChange={(value) => set('rounding', value)}
                  options={[
                    { value: 'none', label: 'Exacto' },
                    { value: '100', label: '100' },
                    { value: '500', label: '500' },
                    { value: '990', label: '990' },
                  ]}
                />
              </>
            ) : (
              <Field
                label="Precio de venta (CLP)"
                value={form.salePriceInput}
                onChangeText={(value) => set('salePriceInput', digitsOnly(value))}
                keyboardType="number-pad"
                placeholder="12990"
              />
            )}
            <View style={styles.preview}>
              <Text style={styles.previewLabel}>
                {form.priceInput === 'direct'
                  ? 'Precio de venta'
                  : 'Precio de venta calculado'}
              </Text>
              <Text style={styles.previewValue}>
                {preview === null
                  ? form.priceInput === 'direct'
                    ? 'Ingresa el precio de venta'
                    : 'Ingresa costo y %'
                  : money(preview)}
              </Text>
              {gain !== null && gainPercent !== null ? (
                <Text style={styles.previewNote}>
                  Ganas {money(gain)} · {gainPercent.toFixed(1)}% del precio
                </Text>
              ) : null}
            </View>
          </Card>

          {existing ? (
            <Card style={styles.section}>
              <Text style={styles.sectionTitle}>Historial de precios</Text>
              {priceHistory.length ? (
                priceHistory.map((item) => (
                  <View key={item.key} style={styles.historyRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyDate}>{formatDateTime(item.at)}</Text>
                      <Text style={styles.historyMeta}>
                        {item.mode === 'margin'
                          ? 'Margen sobre venta'
                          : 'Ganancia sobre costo'}
                        {item.toPercent !== undefined ? ` · ${item.toPercent}%` : ''}
                        {item.rounding !== 'none' ? ` · redondeo ${item.rounding}` : ''}
                      </Text>
                    </View>
                    <View style={styles.historyPrices}>
                      <Text style={styles.historyFrom}>{money(item.fromPrice)}</Text>
                      <Text
                        style={[
                          styles.historyTo,
                          item.toPrice < item.fromPrice && { color: colors.red },
                        ]}>
                        {money(item.toPrice)}
                      </Text>
                    </View>
                  </View>
                ))
              ) : (
                <Text style={styles.hint}>
                  Sin cambios de precio registrados. Se guardarán al modificar el precio.
                </Text>
              )}
            </Card>
          ) : null}

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Inventario</Text>
            <Field
              label="Stock mínimo"
              value={form.minStock}
              onChangeText={(value) => set('minStock', digitsOnly(value))}
              keyboardType="number-pad"
              placeholder="3"
            />
            {!existing ? (
              <Field
                label="Unidades iniciales"
                value={form.stock}
                onChangeText={(value) => set('stock', digitsOnly(value))}
                keyboardType="number-pad"
              />
            ) : (
              <>
                <View style={styles.stockRow}>
                  <Text style={styles.fieldLabel}>Stock actual</Text>
                  <Text style={styles.stockValue}>{existing.stock}</Text>
                </View>
                <Field
                  label="Agregar / quitar unidades"
                  value={stockDelta}
                  onChangeText={(value) => setStockDelta(signedInteger(value))}
                  keyboardType="numbers-and-punctuation"
                  placeholder="Ej. 5 o -2"
                />
                <Button
                  label={adjustStock.isPending ? 'Ajustando…' : 'Ajustar stock'}
                  loading={adjustStock.isPending}
                  variant="secondary"
                  onPress={() => adjustStock.mutate()}
                />
                <Text style={styles.hint}>
                  Cada ajuste queda en el historial de movimientos.
                </Text>
              </>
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
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  stockValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  scanActions: { gap: spacing.sm, marginTop: spacing.sm },
  photo: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    marginTop: spacing.sm,
    backgroundColor: colors.border,
  },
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
  previewNote: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  historyDate: { fontSize: 13, fontWeight: '600', color: colors.text },
  historyMeta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  historyPrices: { alignItems: 'flex-end' },
  historyFrom: {
    fontSize: 12,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  historyTo: { fontSize: 15, fontWeight: '700', color: colors.green },
});
