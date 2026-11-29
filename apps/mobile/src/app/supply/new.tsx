import { outstanding, variantLabel } from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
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
import { Button, Card, Chip, EmptyState, Field } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, spacing } from '@/theme';

export default function NewSupplyScreen() {
  const { orderId, variantId } = useLocalSearchParams<{
    orderId: string;
    variantId: string;
  }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [quantity, setQuantity] = useState('');
  const [eta, setEta] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [unitCost, setUnitCost] = useState('');

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop = query.data?.shop;
  const order = shop?.orders.find((item) => item.id === orderId);
  const line = order?.lines.find((item) => item.variantId === variantId);
  const remaining = order && line
    ? line.quantity -
      (line.delivered ?? 0) -
      line.reserved -
      outstanding(shop!, order.id, line.variantId)
    : 0;
  const suppliers = (shop?.suppliers ?? []).filter((supplier) => supplier.active);

  const save = useMutation({
    mutationFn: () => {
      const amount = Number(quantity || remaining);
      if (!Number.isInteger(amount) || amount < 1 || amount > remaining) {
        throw new Error(`Indica una cantidad entre 1 y ${remaining}.`);
      }
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'supply.create',
        payload: {
          orderId,
          variantId,
          quantity: amount,
          eta,
          supplierId: supplierId || undefined,
          unitCost: unitCost.trim() ? Number(unitCost) : undefined,
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos crear el encargo',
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
            <Text style={styles.heading}>Encargar faltantes</Text>
            {line ? (
              <Text style={styles.subtitle}>
                {variantLabel(
                  shop!.variants.find((item) => item.id === variantId)!,
                )}{' '}
                · {remaining} unidades por encargar
              </Text>
            ) : null}
          </View>

          {remaining > 0 ? (
            <>
              <Card style={styles.section}>
                <Field
                  label={`Unidades a encargar (máx. ${remaining})`}
                  value={quantity}
                  onChangeText={setQuantity}
                  placeholder={String(remaining)}
                  keyboardType="number-pad"
                />
                <Field
                  label="Llegada estimada (opcional)"
                  value={eta}
                  onChangeText={setEta}
                  placeholder="AAAA-MM-DD"
                  keyboardType="numbers-and-punctuation"
                />
                <Field
                  label="Costo unitario (opcional)"
                  value={unitCost}
                  onChangeText={setUnitCost}
                  keyboardType="number-pad"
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
                  <Text style={styles.hint}>
                    Crea proveedores desde la pestaña Proveedores para asociarlos.
                  </Text>
                ) : null}
              </Card>

              <Button
                label={save.isPending ? 'Creando…' : 'Registrar encargo'}
                loading={save.isPending}
                onPress={() => save.mutate()}
              />
            </>
          ) : (
            <EmptyState
              title="No quedan faltantes por encargar"
              text="Todas las unidades ya están reservadas o encargadas."
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.xs },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  heading: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  section: { gap: 2 },
  smallLabel: { fontSize: 12, fontWeight: '600', color: colors.textMuted, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18, marginTop: 8 },
});
