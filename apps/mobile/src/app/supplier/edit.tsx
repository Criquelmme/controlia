import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, MapPin } from 'lucide-react-native';
import { useEffect, useState } from 'react';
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
import { Button, Card, Field } from '@/components/ui';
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
import { openMaps } from '@/lib/maps';
import { listPhotos } from '@/lib/local-shop';
import { capturePhoto, type CapturedPhoto, type PhotoSource } from '@/lib/scan';
import { hasEntitlement, syncPhotos } from '@/lib/sync';
import { colors, spacing } from '@/theme';

type Form = {
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  taxId: string;
  website: string;
  paymentTerms: string;
  leadTimeDays: string;
  notes: string;
  lat: string;
  lng: string;
  accuracy: number | null;
};

const emptyForm: Form = {
  name: '',
  contactName: '',
  phone: '',
  email: '',
  address: '',
  taxId: '',
  website: '',
  paymentTerms: '',
  leadTimeDays: '',
  notes: '',
  lat: '',
  lng: '',
  accuracy: null,
};

type SupplierScanFields = {
  name?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  taxId?: string;
  website?: string;
  paymentTerms?: string;
  notes?: string;
};

export default function SupplierEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [form, setForm] = useState<Form>(emptyForm);
  const [locating, setLocating] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const shopQuery = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const existing = shopQuery.data?.shop.suppliers.find((item) => item.id === id);

  useEffect(() => {
    if (!existing) return;
    setForm({
      name: existing.name,
      contactName: existing.contactName,
      phone: existing.phone,
      email: existing.email,
      address: existing.address,
      taxId: existing.taxId,
      website: existing.website,
      paymentTerms: existing.paymentTerms,
      leadTimeDays: existing.leadTimeDays !== undefined ? String(existing.leadTimeDays) : '',
      notes: existing.notes,
      lat: existing.lat !== undefined ? String(existing.lat) : '',
      lng: existing.lng !== undefined ? String(existing.lng) : '',
      accuracy: existing.accuracy ?? null,
    });
  }, [existing?.id]);

  // Muestra la última foto guardada de este proveedor (si existe).
  useEffect(() => {
    if (!id) return;
    const owner = activeOwnerId() ?? session?.user.id ?? '';
    const saved = listPhotos(owner, 'supplier', id)[0];
    if (!saved) return;
    setPhotoUri(
      saved.localUri ??
        (saved.base64 ? `data:${saved.mime};base64,${saved.base64}` : null),
    );
  }, [id, session?.user.id]);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function applyShopResponse(data: ShopResponse) {
    queryClient.setQueryData(['shop', session?.user.id], data);
    router.back();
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
        'supplier',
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
        'supplier',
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
    const text = result.visibleText
      ? `\n\nTexto leído: ${result.visibleText.slice(0, 200)}`
      : '';
    Alert.alert(
      '¿Es este proveedor?',
      `${result.summary}${text}\n\nSe completarán solo los campos vacíos.`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Sí, completar',
          onPress: () => applyScan(result.fields as SupplierScanFields),
        },
      ],
    );
  }

  function applyScan(fields: SupplierScanFields) {
    const merge = (current: string, detected?: string) =>
      current.trim() ? current : (detected ?? '');
    setForm((current) => ({
      ...current,
      name: merge(current.name, fields.name),
      contactName: merge(current.contactName, fields.contactName),
      phone: merge(current.phone, fields.phone),
      email: merge(current.email, fields.email),
      address: merge(current.address, fields.address),
      taxId: merge(current.taxId, fields.taxId),
      website: merge(current.website, fields.website),
      paymentTerms: merge(current.paymentTerms, fields.paymentTerms),
      notes: merge(current.notes, fields.notes),
    }));
  }

  const save = useMutation({
    mutationFn: () => {
      if (!form.name.trim()) throw new Error('Ingresa el nombre del proveedor.');
      const lat = form.lat.trim() ? Number(form.lat) : undefined;
      const lng = form.lng.trim() ? Number(form.lng) : undefined;
      if ((lat === undefined) !== (lng === undefined)) {
        throw new Error('Ingresa latitud y longitud juntas, o ninguna.');
      }
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'supplier.save',
        payload: {
          ...(existing ? { supplierId: existing.id } : {}),
          name: form.name,
          contactName: form.contactName,
          phone: form.phone,
          email: form.email,
          address: form.address,
          taxId: form.taxId,
          website: form.website,
          paymentTerms: form.paymentTerms,
          leadTimeDays: form.leadTimeDays.trim()
            ? Number(form.leadTimeDays)
            : undefined,
          notes: form.notes,
          lat,
          lng,
          accuracy: form.accuracy ?? undefined,
        },
      });
    },
    onSuccess: applyShopResponse,
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  const archive = useMutation({
    mutationFn: () =>
      sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'supplier.archive',
        payload: { supplierId: existing?.id },
      }),
    onSuccess: applyShopResponse,
    onError: (error) =>
      Alert.alert(
        'No pudimos archivar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  async function useMyLocation() {
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert(
          'Permiso de ubicación',
          'Puedes ingresar las coordenadas manualmente o habilitar el permiso en los ajustes del teléfono.',
        );
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const lat = position.coords.latitude.toFixed(6);
      const lng = position.coords.longitude.toFixed(6);
      set('lat', lat);
      set('lng', lng);
      set('accuracy', position.coords.accuracy ? Math.round(position.coords.accuracy) : null);
      if (!form.address.trim()) {
        const places = await Location.reverseGeocodeAsync({
          latitude: Number(lat),
          longitude: Number(lng),
        });
        const place = places[0];
        if (place) {
          const address = [
            place.street,
            place.streetNumber,
            place.district,
            place.city,
            place.region,
          ]
            .filter(Boolean)
            .join(' ');
          if (address) set('address', address);
        }
      }
    } catch {
      Alert.alert('Ubicación no disponible', 'Intenta nuevamente o ingrésala manualmente.');
    } finally {
      setLocating(false);
    }
  }

  const hasCoords = Boolean(form.lat.trim() && form.lng.trim());
  const lat = Number(form.lat);
  const lng = Number(form.lng);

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
              {existing ? 'Editar proveedor' : 'Nuevo proveedor'}
            </Text>
          </View>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Escanear con IA</Text>
            <Text style={styles.helper}>
              Toma una foto de la tarjeta, letrero o documento del proveedor. Primero
              se lee el texto visible y, si no alcanza, se interpreta la imagen.
            </Text>
            {photoUri ? (
              <Image
                source={{ uri: photoUri }}
                style={styles.photo}
                resizeMode="cover"
                accessibilityLabel="Foto del proveedor"
              />
            ) : null}
            <View style={styles.locationActions}>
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
            <Text style={styles.sectionTitle}>Datos de contacto</Text>
            <Field
              label="Nombre"
              value={form.name}
              onChangeText={(value) => set('name', value)}
              placeholder="Distribuidora Sur"
              autoCapitalize="words"
            />
            <Field
              label="Persona de contacto"
              value={form.contactName}
              onChangeText={(value) => set('contactName', value)}
              autoCapitalize="words"
            />
            <Field
              label="Teléfono"
              value={form.phone}
              onChangeText={(value) => set('phone', value)}
              keyboardType="phone-pad"
            />
            <Field
              label="Correo"
              value={form.email}
              onChangeText={(value) => set('email', value)}
              keyboardType="email-address"
            />
            <Field
              label="RUT"
              value={form.taxId}
              onChangeText={(value) => set('taxId', value)}
            />
            <Field
              label="Sitio web"
              value={form.website}
              onChangeText={(value) => set('website', value)}
              keyboardType="url"
            />
            <Field
              label="Condiciones de pago"
              value={form.paymentTerms}
              onChangeText={(value) => set('paymentTerms', value)}
              placeholder="30 días, contado…"
            />
            <Field
              label="Plazo de entrega (días)"
              value={form.leadTimeDays}
              onChangeText={(value) => set('leadTimeDays', value)}
              keyboardType="number-pad"
            />
            <Field
              label="Notas"
              value={form.notes}
              onChangeText={(value) => set('notes', value)}
              multiline
              inputStyle={styles.multiline}
            />
          </Card>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Ubicación</Text>
            <Text style={styles.helper}>
              Guarda la ubicación para abrirla en Maps y calcular la distancia desde tu
              tienda principal.
            </Text>
            <Field
              label="Dirección"
              value={form.address}
              onChangeText={(value) => set('address', value)}
              autoCapitalize="words"
            />
            <View style={styles.coordsRow}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Latitud"
                  value={form.lat}
                  onChangeText={(value) => set('lat', value)}
                  keyboardType="numbers-and-punctuation"
                  placeholder="-33.4489"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Longitud"
                  value={form.lng}
                  onChangeText={(value) => set('lng', value)}
                  keyboardType="numbers-and-punctuation"
                  placeholder="-70.6693"
                />
              </View>
            </View>
            {hasCoords ? (
              <View style={styles.locationBox}>
                <MapPin size={16} color={colors.green} />
                <Text style={styles.locationText}>
                  {lat.toFixed(5)}, {lng.toFixed(5)}
                  {form.accuracy ? ` · ±${form.accuracy} m` : ''}
                </Text>
              </View>
            ) : null}
            <View style={styles.locationActions}>
              <Button
                label={locating ? 'Obteniendo…' : 'Usar mi ubicación'}
                variant="secondary"
                loading={locating}
                onPress={() => void useMyLocation()}
              />
              {hasCoords ? (
                <>
                  <Button
                    label="Abrir en Maps"
                    variant="ghost"
                    onPress={() => void openMaps(lat, lng, form.name)}
                  />
                  <Button
                    label="Quitar ubicación"
                    variant="ghost"
                    onPress={() => {
                      set('lat', '');
                      set('lng', '');
                      set('accuracy', null);
                    }}
                  />
                </>
              ) : null}
            </View>
          </Card>

          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar proveedor'}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />

          {existing ? (
            <Button
              label={archive.isPending ? 'Archivando…' : 'Archivar proveedor'}
              variant="ghost"
              loading={archive.isPending}
              onPress={() =>
                Alert.alert(
                  'Archivar proveedor',
                  'Dejará de aparecer como activo, pero su historial se conserva.',
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Archivar',
                      style: 'destructive',
                      onPress: () => archive.mutate(),
                    },
                  ],
                )
              }
            />
          ) : null}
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
  photo: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    marginTop: spacing.sm,
    backgroundColor: colors.border,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  helper: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: spacing.sm,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 },
  coordsRow: { flexDirection: 'row', gap: spacing.md },
  locationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.greenSoft,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  locationText: { color: colors.green, fontWeight: '600', fontSize: 13 },
  locationActions: { gap: spacing.sm },
});
