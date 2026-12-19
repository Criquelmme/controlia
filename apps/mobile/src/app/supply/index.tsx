import { type Shop } from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { ChevronLeft, Package } from 'lucide-react-native';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState, ListTotal, SectionTitle } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, money } from '@/lib/format';
import { colors, spacing } from '@/theme';

export default function SuppliesScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = session?.access_token ?? '';
  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop: Shop | undefined = query.data?.shop;
  const supplies = [...(shop?.supplies ?? [])].reverse();
  const suppliesWithCost = supplies.filter(
    (supply) => !supply.cancelled && supply.unitCost !== undefined,
  );
  const suppliesTotal = suppliesWithCost.reduce(
    (sum, supply) => sum + (supply.unitCost ?? 0) * supply.quantity,
    0,
  );

  const cancel = useMutation({
    mutationFn: (supplyId: string) =>
      sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'supply.cancel',
        payload: { supplyId },
      }),
    onSuccess: (data: ShopResponse) =>
      queryClient.setQueryData(['shop', session?.user.id], data),
    onError: (error) =>
      Alert.alert(
        'No pudimos cancelar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <SectionTitle
          title="Encargos"
          subtitle="Lo que viene en camino para completar pedidos."
        />

        {supplies.length ? (
          <>
            <ListTotal
              label="Total estimado de encargos"
              value={money(suppliesTotal)}
              note={`${suppliesWithCost.length} de ${supplies.length} con costo · no incluye cancelados`}
            />
            <View style={styles.list}>
            {supplies.map((supply) => {
              const order = shop?.orders.find((item) => item.id === supply.orderId);
              const variant = shop?.variants.find((item) => item.id === supply.variantId);
              const supplier = shop?.suppliers.find(
                (item) => item.id === supply.supplierId,
              );
              const client = shop?.clients.find((item) => item.id === order?.clientId);
              const closed = supply.cancelled || supply.received === supply.quantity;
              return (
                <Card key={supply.id} style={styles.card}>
                  <View style={styles.row}>
                    <View style={styles.iconBox}>
                      <Package size={20} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{variant?.name ?? 'Producto'}</Text>
                      <Text style={styles.meta}>
                        {order ? `#${String(order.number).padStart(4, '0')}` : ''} ·{' '}
                        {client?.name ?? 'Cliente'}
                      </Text>
                      <Text style={styles.meta}>
                        {supply.received} de {supply.quantity} recibidas
                        {supply.eta ? ` · llega ${formatDate(supply.eta)}` : ''}
                      </Text>
                      {supplier ? (
                        <Text style={styles.meta}>Proveedor: {supplier.name}</Text>
                      ) : null}
                      {supply.unitCost !== undefined ? (
                        <Text style={styles.meta}>
                          Costo {money(supply.unitCost)} c/u · Total{' '}
                          {money(supply.unitCost * supply.quantity)}
                        </Text>
                      ) : null}
                    </View>
                    <Badge
                      label={
                        supply.cancelled
                          ? 'Cancelado'
                          : supply.received === supply.quantity
                            ? 'Recibido'
                            : 'En camino'
                      }
                      tone={
                        supply.cancelled
                          ? 'neutral'
                          : supply.received === supply.quantity
                            ? 'green'
                            : 'amber'
                      }
                    />
                  </View>
                  {!closed ? (
                    <View style={styles.actions}>
                      <Button
                        label="Recibir"
                        variant="secondary"
                        onPress={() =>
                          router.push({
                            pathname: '/supply/receive',
                            params: { id: supply.id },
                          })
                        }
                      />
                      <Button
                        label="Cancelar"
                        variant="ghost"
                        onPress={() =>
                          Alert.alert(
                            'Cancelar encargo',
                            'Se cerrará la parte pendiente. Lo ya recibido queda en inventario.',
                            [
                              { text: 'Volver', style: 'cancel' },
                              {
                                text: 'Cancelar',
                                style: 'destructive',
                                onPress: () => cancel.mutate(supply.id),
                              },
                            ],
                          )
                        }
                      />
                    </View>
                  ) : null}
                </Card>
              );
            })}
            </View>
          </>
        ) : query.isLoading ? (
          <EmptyState title="Cargando encargos…" text="Un momento." />
        ) : (
          <EmptyState
            title="Todo lo que falta, bajo control"
            text="Desde un pedido con faltantes puedes encargar productos y seguir su llegada."
            action={
              <Button label="Ir a pedidos" onPress={() => router.push('/orders')} />
            }
          />
        )}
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
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  actions: { flexDirection: 'row', gap: spacing.sm },
});
