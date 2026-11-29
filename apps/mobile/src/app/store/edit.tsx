import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, MapPin } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Field } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { openMaps } from '@/lib/maps';
import { colors, spacing } from '@/theme';

type Form = {
  name: string;
  address: string;
  commune: string;
  city: string;
  phone: string;
  email: string;
  hours: string;
  notes: string;
  lat: string;
  lng: string;
  isDefault: boolean;
};

const emptyForm: Form = {
  name: '',
  address: '',
  commune: '',
  city: '',
  phone: '',
  email: '',
  hours: '',
  notes: '',
  lat: '',
  lng: '',
  isDefault: false,
};

export default function StoreEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [form, setForm] = useState<Form>(emptyForm);
  const [locating, setLocating] = useState(false);

  const shopQuery = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const existing = shopQuery.data?.shop.stores.find((store) => store.id === id);

  useEffect(() => {
    if (!existing) return;
    setForm({
      name: existing.name,
      address: existing.address,
      commune: existing.commune,
      city: existing.city,
      phone: existing.phone,
      email: existing.email,
      hours: existing.hours,
      notes: existing.notes,
      lat: existing.lat !== undefined ? String(existing.lat) : '',
      lng: existing.lng !== undefined ? String(existing.lng) : '',
      isDefault: existing.isDefault,
    });
  }, [existing?.id]);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function applyShopResponse(data: ShopResponse) {
    queryClient.setQueryData(['shop', session?.user.id], data);
    router.back();
  }

  const save = useMutation({
    mutationFn: () => {
      if (!form.name.trim()) throw new Error('Ingresa el nombre de la tienda.');
      const lat = form.lat.trim() ? Number(form.lat) : undefined;
      const lng = form.lng.trim() ? Number(form.lng) : undefined;
      if ((lat === undefined) !== (lng === undefined)) {
        throw new Error('Ingresa latitud y longitud juntas, o ninguna.');
      }
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'store.save',
        payload: {
          ...(existing ? { storeId: existing.id } : {}),
          name: form.name,
          address: form.address,
          commune: form.commune,
          city: form.city,
          phone: form.phone,
          email: form.email,
          hours: form.hours,
          notes: form.notes,
          lat,
          lng,
          isDefault: form.isDefault,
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
        kind: 'store.archive',
        payload: { storeId: existing?.id },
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
          if (!form.city && place.city) set('city', place.city);
          if (!form.commune && place.district) set('commune', place.district);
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
              {existing ? 'Editar tienda' : 'Nueva tienda'}
            </Text>
          </View>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Datos de la tienda</Text>
            <Field
              label="Nombre"
              value={form.name}
              onChangeText={(value) => set('name', value)}
              placeholder="Sucursal Centro"
              autoCapitalize="words"
            />
            <Field
              label="Dirección"
              value={form.address}
              onChangeText={(value) => set('address', value)}
              autoCapitalize="words"
            />
            <View style={styles.twoCols}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Comuna"
                  value={form.commune}
                  onChangeText={(value) => set('commune', value)}
                  autoCapitalize="words"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Ciudad"
                  value={form.city}
                  onChangeText={(value) => set('city', value)}
                  autoCapitalize="words"
                />
              </View>
            </View>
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
              label="Horario"
              value={form.hours}
              onChangeText={(value) => set('hours', value)}
              placeholder="Lun a Sáb · 10:00 a 20:00"
            />
            <Field
              label="Notas"
              value={form.notes}
              onChangeText={(value) => set('notes', value)}
              multiline
              inputStyle={styles.multiline}
            />
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchLabel}>Tienda principal</Text>
                <Text style={styles.hint}>
                  Se usa como referencia para distancias y como tienda por defecto.
                </Text>
              </View>
              <Switch
                value={form.isDefault}
                onValueChange={(value) => set('isDefault', value)}
                trackColor={{ true: colors.primary }}
              />
            </View>
          </Card>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Ubicación</Text>
            <View style={styles.twoCols}>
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
                    }}
                  />
                </>
              ) : null}
            </View>
          </Card>

          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar tienda'}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />

          {existing ? (
            <Button
              label={archive.isPending ? 'Archivando…' : 'Archivar tienda'}
              variant="ghost"
              loading={archive.isPending}
              onPress={() =>
                Alert.alert(
                  'Archivar tienda',
                  'Dejará de estar activa. Si era la principal, se elegirá otra.',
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
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  twoCols: { flexDirection: 'row', gap: spacing.md },
  multiline: { minHeight: 84, textAlignVertical: 'top', paddingTop: 12 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  switchLabel: { fontSize: 14, fontWeight: '600', color: colors.text },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18, marginTop: 2 },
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
