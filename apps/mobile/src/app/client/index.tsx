import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronLeft, Plus, UserRound } from 'lucide-react-native';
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
import { Button, Card, EmptyState, ListTotal, SectionTitle } from '@/components/ui';
import { getShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

export default function ClientsScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const token = session?.access_token ?? '';
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop = query.data?.shop;
  const clients = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return (shop?.clients ?? []).filter((client) =>
      !term
        ? true
        : `${client.name} ${client.phone} ${client.email ?? ''}`
            .toLocaleLowerCase()
            .includes(term),
    );
  }, [shop, search]);

  const clientSummaries = useMemo(
    () =>
      clients.map((client) => {
        const orders = (shop?.orders ?? []).filter(
          (order) => order.clientId === client.id && order.status !== 'cancelled',
        );
        const pending = orders
          .filter((order) => !order.paidAt)
          .reduce((sum, order) => sum + order.total, 0);
        return { client, orderCount: orders.length, pending };
      }),
    [clients, shop],
  );
  const pendingTotal = clientSummaries.reduce((sum, item) => sum + item.pending, 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <SectionTitle
          title="Clientes"
          subtitle="Contacto, historial de pedidos y saldo pendiente."
        />
        <Button label="Nuevo cliente" onPress={() => router.push('/client/edit')} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por nombre, teléfono o correo…"
          placeholderTextColor={colors.textMuted}
          style={styles.search}
        />

        {clients.length ? (
          <>
            <ListTotal
              label="Total por cobrar"
              value={money(pendingTotal)}
              note={`${clients.length} ${clients.length === 1 ? 'cliente' : 'clientes'}`}
            />
            <View style={styles.list}>
            {clientSummaries.map(({ client, orderCount, pending }) => {
              return (
                <Pressable
                  key={client.id}
                  onPress={() =>
                    router.push({
                      pathname: '/client/edit',
                      params: { id: client.id },
                    })
                  }>
                  <Card style={styles.card}>
                    <View style={styles.row}>
                      <View style={styles.avatar}>
                        <UserRound size={20} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name}>{client.name}</Text>
                        <Text style={styles.meta}>
                          {client.phone || 'Sin teléfono'}
                          {client.email ? ` · ${client.email}` : ''}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.orders}>{orderCount} pedidos</Text>
                        <Text style={styles.pending}>{money(pending)}</Text>
                      </View>
                    </View>
                  </Card>
                </Pressable>
              );
            })}
            </View>
          </>
        ) : query.isLoading ? (
          <EmptyState title="Cargando clientes…" text="Un momento." />
        ) : (
          <EmptyState
            title={shop?.clients.length ? 'Sin coincidencias' : 'Tu comunidad empieza aquí'}
            text={
              shop?.clients.length
                ? 'Prueba con otro nombre, teléfono o correo.'
                : 'Agrega a tu primer cliente para empezar a registrar pedidos.'
            }
            action={
              <Button
                label="Agregar cliente"
                onPress={() => router.push('/client/edit')}
              />
            }
          />
        )}

      </ScrollView>
      <Pressable
        style={styles.fab}
        onPress={() => router.push('/client/edit')}
        accessibilityRole="button"
        accessibilityLabel="Crear cliente">
        <Plus size={26} color={colors.white} />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 110 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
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
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  orders: { fontSize: 12, color: colors.textMuted },
  pending: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 2 },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
