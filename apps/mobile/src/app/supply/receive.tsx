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
import { Button, Card, EmptyState, Field } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, spacing } from '@/theme';

export default function ReceiveSupplyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [quantity, setQuantity] = useState('');

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop = query.data?.shop;
  const supply = shop?.supplies.find((item) => item.id === id);
  const remaining = supply ? supply.quantity - supply.received : 0;

  const save = useMutation({
    mutationFn: () => {
      const amount = Number(quantity || remaining);
      if (!Number.isInteger(amount) || amount < 1 || amount > remaining) {
        throw new Error(`Indica una cantidad entre 1 y ${remaining}.`);
      }
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'supply.receive',
        payload: { supplyId: id, quantity: amount },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos recibir el encargo',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Pressable style={styles.back} onPress={() => router.back()}>
              <ChevronLeft size={18} color={colors.primary} />
              <Text style={styles.backText}>Volver</Text>
            </Pressable>
            <Text style={styles.heading}>Recibir encargo</Text>
            <Text style={styles.subtitle}>
              {remaining} unidades pendientes. El stock se suma y se reserva
              primero para el pedido de origen.
            </Text>
          </View>

          {remaining > 0 ? (
            <>
              <Card style={styles.section}>
                <Field
                  label={`Cantidad recibida (máx. ${remaining})`}
                  value={quantity}
                  onChangeText={setQuantity}
                  placeholder={String(remaining)}
                  keyboardType="number-pad"
                />
              </Card>
              <Button
                label={save.isPending ? 'Recibiendo…' : 'Confirmar recepción'}
                loading={save.isPending}
                onPress={() => save.mutate()}
              />
            </>
          ) : (
            <EmptyState
              title="Encargo cerrado"
              text="Ya se recibieron todas las unidades o el encargo fue cancelado."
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
});
