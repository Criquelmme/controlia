import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { MapPin, ChevronLeft, Phone, Plus, Truck } from 'lucide-react-native';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState, SectionTitle } from '@/components/ui';
import { getShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { distanceKm, openMaps } from '@/lib/maps';
import { colors, spacing } from '@/theme';

export default function SuppliersScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const token = session?.access_token ?? '';
  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const shop = query.data?.shop;
  const suppliers = shop?.suppliers ?? [];
  const defaultStore = shop?.stores.find((store) => store.isDefault && store.active);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Volver">
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <SectionTitle
          title="Proveedores"
          subtitle="Contacto, productos que suministra y ubicación en el mapa."
        />

        <Button
          label="Nuevo proveedor"
          onPress={() => router.push('/supplier/edit')}
        />
        <Button
          label="Ideas de compra"
          variant="secondary"
          onPress={() => router.push('/purchase-ideas')}
        />

        {query.isLoading && !shop ? (
          <EmptyState title="Cargando proveedores…" text="Un momento." />
        ) : suppliers.length ? (
          <View style={styles.list}>
            {suppliers.map((supplier) => {
              const distance =
                supplier.lat !== undefined &&
                supplier.lng !== undefined &&
                defaultStore?.lat !== undefined &&
                defaultStore.lng !== undefined
                  ? Math.round(
                      distanceKm(
                        { lat: supplier.lat, lng: supplier.lng },
                        { lat: defaultStore.lat, lng: defaultStore.lng },
                      ) * 10,
                    ) / 10
                  : null;
              return (
                <Pressable
                  key={supplier.id}
                  onPress={() =>
                    router.push({
                      pathname: '/supplier/edit',
                      params: { id: supplier.id },
                    })
                  }>
                  <Card style={[styles.card, !supplier.active && styles.inactive]}>
                    <View style={styles.top}>
                      <View style={styles.iconBox}>
                        <Truck size={20} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name}>{supplier.name}</Text>
                        {supplier.contactName ? (
                          <Text style={styles.meta}>{supplier.contactName}</Text>
                        ) : null}
                      </View>
                      <Badge
                        label={supplier.active ? 'Activo' : 'Archivado'}
                        tone={supplier.active ? 'green' : 'neutral'}
                      />
                    </View>

                    <View style={styles.lines}>
                      {supplier.phone ? (
                        <View style={styles.line}>
                          <Phone size={14} color={colors.textMuted} />
                          <Text style={styles.lineText}>{supplier.phone}</Text>
                        </View>
                      ) : null}
                      {supplier.lat !== undefined && supplier.lng !== undefined ? (
                        <Pressable
                          style={styles.line}
                          onPress={(event) => {
                            event.stopPropagation();
                            void openMaps(
                              supplier.lat!,
                              supplier.lng!,
                              supplier.name,
                            );
                          }}>
                          <MapPin size={14} color={colors.green} />
                          <Text style={[styles.lineText, styles.link]}>
                            {supplier.lat.toFixed(4)}, {supplier.lng.toFixed(4)}
                            {distance !== null ? ` · ${distance} km` : ''}
                          </Text>
                        </Pressable>
                      ) : (
                        <View style={styles.line}>
                          <MapPin size={14} color={colors.textMuted} />
                          <Text style={styles.lineText}>Sin ubicación registrada</Text>
                        </View>
                      )}
                    </View>
                  </Card>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <EmptyState
            title="Aún no hay proveedores"
            text="Agrega el primero con su contacto y ubicación. Podrás abrirla en Maps con un toque."
            action={
              <Button
                label="Agregar proveedor"
                onPress={() => router.push('/supplier/edit')}
              />
            }
          />
        )}

        {!suppliers.length && !query.isLoading ? (
          <Pressable style={styles.addRow} onPress={() => router.push('/supplier/edit')}>
            <Plus size={16} color={colors.primary} />
            <Text style={styles.addText}>Crear proveedor</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  list: { gap: spacing.sm },
  card: { gap: spacing.md },
  inactive: { opacity: 0.6 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  lines: { gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineText: { fontSize: 13, color: colors.textMuted },
  link: { color: colors.primary, fontWeight: '600' },
  addRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.md,
  },
  addText: { color: colors.primary, fontWeight: '700' },
});
