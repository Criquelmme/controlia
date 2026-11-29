import { lineAttributes } from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, EmptyState, Field } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, radius, spacing } from '@/theme';

export default function DeliverOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const order = query.data?.shop.orders.find((item) => item.id === id);
  const pendingLines = useMemo(
    () => (order?.lines ?? []).filter((line) => line.reserved > 0),
    [order],
  );
  const [quantities, setQuantities] = useState<Record<string, string>>({});

  function valueFor(variantId: string, reserved: number) {
    return quantities[variantId] ?? String(reserved);
  }

  const save = useMutation({
    mutationFn: () => {
      const lines = pendingLines
        .map((line) => ({
          variantId: line.variantId,
          quantity: Number(valueFor(line.variantId, line.reserved)),
        }))
        .filter((line) => line.quantity > 0);
      if (!lines.length) throw new Error('Indica al menos una unidad para entregar.');
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'order.deliver',
        payload: { orderId: id, lines },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos registrar la entrega',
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
            <Text style={styles.heading}>Registrar entrega</Text>
            <Text style={styles.subtitle}>
              Solo puedes entregar unidades reservadas. El pedido sigue pendiente
              mientras falten productos.
            </Text>
          </View>

          {pendingLines.length ? (
            <Card style={styles.section}>
              {pendingLines.map((line) => (
                <View key={line.variantId} style={styles.line}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lineName}>{line.name}</Text>
                    <Text style={styles.meta}>
                      {lineAttributes(line)
                        .map((attribute) => attribute.value)
                        .join(' / ')}
                    </Text>
                    <Text style={styles.meta}>
                      {line.reserved} disponibles para entregar
                    </Text>
                  </View>
                  <View style={styles.inputBox}>
                    <Field
                      label="Cantidad"
                      value={valueFor(line.variantId, line.reserved)}
                      onChangeText={(value) =>
                        setQuantities((current) => ({
                          ...current,
                          [line.variantId]: value,
                        }))
                      }
                      keyboardType="number-pad"
                    />
                  </View>
                </View>
              ))}
            </Card>
          ) : (
            <EmptyState
              title="Sin unidades reservadas"
              text="Registra stock o recibe un encargo antes de entregar."
            />
          )}

          <Button
            label={save.isPending ? 'Registrando…' : 'Confirmar entrega'}
            loading={save.isPending}
            disabled={!pendingLines.length}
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
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  section: { gap: spacing.sm },
  line: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  lineName: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  inputBox: { width: 110 },
});
