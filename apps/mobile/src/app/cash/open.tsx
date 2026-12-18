import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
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
import { Button, Card, Field } from '@/components/ui';
import { sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { colors, spacing } from '@/theme';

export default function CashOpenScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const amountValue = Number(amount.replace(/\D/g, '')) || 0;

  const open = useMutation({
    mutationFn: () =>
      sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'cash.open',
        payload: {
          openingAmount: amountValue,
          openingNote: note.trim(),
          ...(session?.user.email ? { openedBy: session.user.email } : {}),
        },
      }),
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos abrir la caja',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable style={styles.back} onPress={() => router.back()}>
              <ChevronLeft size={18} color={colors.primary} />
              <Text style={styles.backText}>Volver</Text>
            </Pressable>
            <Text style={styles.heading}>Abrir caja</Text>
            <Text style={styles.subtitle}>
              Inicia un nuevo día de ventas. Todas las ventas y cobros quedarán en esta
              caja hasta que la cierres, aunque pase la medianoche.
            </Text>
          </View>

          <Card style={styles.section}>
            <Field
              label="Efectivo inicial en caja (opcional)"
              value={amount}
              onChangeText={(value) => setAmount(value.replace(/\D/g, ''))}
              placeholder="0"
              keyboardType="number-pad"
              hint={
                amountValue > 0
                  ? `= ${money(amountValue)} · efectivo con el que empiezas para dar vuelto`
                  : 'Es el efectivo con el que empiezas para dar vuelto. Puedes dejarlo en 0.'
              }
            />
            <Field
              label="Nota (opcional)"
              value={note}
              onChangeText={setNote}
              placeholder="Ej: Feria de fin de semana"
              inputStyle={styles.noteInput}
              multiline
            />
          </Card>

          <Button
            label={open.isPending ? 'Abriendo…' : 'Abrir caja'}
            loading={open.isPending}
            onPress={() => open.mutate()}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  header: { gap: spacing.xs },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  heading: { fontSize: 22, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  section: { gap: spacing.xs },
  noteInput: { minHeight: 72, textAlignVertical: 'top', paddingTop: spacing.sm },
});
