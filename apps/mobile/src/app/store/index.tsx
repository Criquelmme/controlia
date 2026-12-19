import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronLeft, MapPin, Plus, Store as StoreIcon } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState, SectionTitle } from '@/components/ui';
import { getShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { openMaps } from '@/lib/maps';
import { colors, spacing } from '@/theme';

export default function StoresScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const token = session?.access_token ?? '';
  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const stores = query.data?.shop.stores ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <SectionTitle
          title="Tiendas"
          subtitle="Sucursales, contacto, horario y ubicación."
        />
        <Button label="Nueva tienda" onPress={() => router.push('/store/edit')} />

        {stores.length ? (
          <View style={styles.list}>
            {stores.map((store) => (
              <Pressable
                key={store.id}
                onPress={() =>
                  router.push({
                    pathname: '/store/edit',
                    params: { id: store.id },
                  })
                }>
                <Card style={[styles.card, !store.active && styles.inactive]}>
                  <View style={styles.row}>
                    <View style={styles.iconBox}>
                      <StoreIcon size={20} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{store.name}</Text>
                      <Text style={styles.meta}>
                        {[store.address, store.commune, store.city]
                          .filter(Boolean)
                          .join(', ') || 'Sin dirección'}
                      </Text>
                    </View>
                    {store.isDefault ? (
                      <Badge label="Principal" tone="blue" />
                    ) : !store.active ? (
                      <Badge label="Archivada" tone="neutral" />
                    ) : null}
                  </View>
                  {store.lat !== undefined && store.lng !== undefined ? (
                    <Pressable
                      style={styles.mapRow}
                      onPress={(event) => {
                        event.stopPropagation();
                        void openMaps(store.lat!, store.lng!, store.name);
                      }}>
                      <MapPin size={14} color={colors.green} />
                      <Text style={styles.mapText}>
                        {store.lat.toFixed(4)}, {store.lng.toFixed(4)} · Abrir en Maps
                      </Text>
                    </Pressable>
                  ) : (
                    <View style={styles.mapRow}>
                      <MapPin size={14} color={colors.textMuted} />
                      <Text style={styles.muted}>Sin ubicación registrada</Text>
                    </View>
                  )}
                </Card>
              </Pressable>
            ))}
          </View>
        ) : query.isLoading ? (
          <EmptyState title="Cargando tiendas…" text="Un momento." />
        ) : (
          <EmptyState
            title="Tu primera sucursal"
            text="Agrega la tienda principal con su dirección y ubicación para abrirla en Maps."
            action={
              <Button label="Agregar tienda" onPress={() => router.push('/store/edit')} />
            }
          />
        )}

        <Pressable style={styles.addRow} onPress={() => router.push('/store/edit')}>
          <Plus size={16} color={colors.primary} />
          <Text style={styles.addText}>Crear tienda</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  list: { gap: spacing.sm },
  card: { gap: spacing.md },
  inactive: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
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
  mapRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mapText: { color: colors.green, fontSize: 13, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: 13 },
  addRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.md,
  },
  addText: { color: colors.primary, fontWeight: '700' },
});
