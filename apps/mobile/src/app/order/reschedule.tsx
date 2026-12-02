import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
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
import { Button, Card } from '@/components/ui';
import { DateField } from '@/components/DateField';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import { colors, spacing } from '@/theme';

export default function RescheduleOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [dueDate, setDueDate] = useState('');

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const order = query.data?.shop.orders.find((item) => item.id === id);

  useEffect(() => {
    if (order && !dueDate) setDueDate(order.dueDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id]);

  const save = useMutation({
    mutationFn: () => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
        throw new Error('Ingresa la fecha como AAAA-MM-DD.');
      }
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'payment.reschedule',
        payload: { orderId: id, dueDate },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos cambiar la fecha',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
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
            <Text style={styles.heading}>Cambiar fecha de pago</Text>
            <Text style={styles.subtitle}>
              La fecha anterior queda en el historial. Esto no registra un pago.
            </Text>
          </View>

          <Card style={styles.section}>
            <Text style={styles.currentLabel}>Fecha de compromiso actual</Text>
            <Text style={styles.currentValue}>
              {order ? formatDate(order.dueDate) : 'Cargando…'}
            </Text>
          </Card>

          <Card style={styles.section}>
            <DateField
              label="Nueva fecha de compromiso"
              value={dueDate}
              onChange={setDueDate}
            />
          </Card>

          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar fecha'}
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
  content: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.xs },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  heading: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  section: { gap: 2 },
  currentLabel: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  currentValue: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: 4 },
});
