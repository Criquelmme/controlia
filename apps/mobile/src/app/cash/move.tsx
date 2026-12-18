import {
  CASH_CATEGORIES,
  type CashCategory,
  type CashMovementType,
} from '@controlia/domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
import { Button, Card, Chip, Field, Segmented } from '@/components/ui';
import { sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { colors, spacing } from '@/theme';

function firstCategory(type: CashMovementType): CashCategory {
  return CASH_CATEGORIES.find((item) => item.type === type)!.id;
}

export default function CashMoveScreen() {
  const params = useLocalSearchParams<{ type?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';

  const [type, setType] = useState<CashMovementType>(
    params.type === 'out' ? 'out' : 'in',
  );
  const [category, setCategory] = useState<CashCategory>(() =>
    firstCategory(params.type === 'out' ? 'out' : 'in'),
  );
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const amountValue = Number(amount.replace(/\D/g, '')) || 0;
  const categories = CASH_CATEGORIES.filter((item) => item.type === type);

  function changeType(next: CashMovementType) {
    setType(next);
    setCategory(firstCategory(next));
  }

  const save = useMutation({
    mutationFn: () => {
      if (!Number.isInteger(amountValue) || amountValue < 1) {
        throw new Error('Ingresa un monto mayor que cero.');
      }
      if (type === 'out' && !note.trim()) {
        throw new Error('Escribe una descripción para la salida.');
      }
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'cash.move',
        payload: {
          type,
          category,
          amount: amountValue,
          note: note.trim(),
          ...(session?.user.email ? { createdBy: session.user.email } : {}),
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar el movimiento',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable style={styles.back} onPress={() => router.back()}>
              <ChevronLeft size={18} color={colors.primary} />
              <Text style={styles.backText}>Volver</Text>
            </Pressable>
            <Text style={styles.heading}>Nuevo movimiento</Text>
            <Text style={styles.subtitle}>
              Registra dinero que entra o sale de la caja del negocio.
            </Text>
          </View>

          <Card style={styles.section}>
            <Text style={styles.smallLabel}>Tipo</Text>
            <Segmented
              options={[
                { value: 'in', label: 'Entrada' },
                { value: 'out', label: 'Salida' },
              ]}
              value={type}
              onChange={changeType}
            />

            <Field
              label="Monto"
              value={amount}
              onChangeText={(value) => setAmount(value.replace(/\D/g, ''))}
              placeholder="20000"
              keyboardType="number-pad"
              hint={amountValue > 0 ? `= ${money(amountValue)}` : undefined}
            />

            <Text style={styles.smallLabel}>Categoría</Text>
            <View style={styles.chips}>
              {categories.map((item) => (
                <Chip
                  key={item.id}
                  label={item.label}
                  active={category === item.id}
                  onPress={() => setCategory(item.id)}
                />
              ))}
            </View>

            <Field
              label={type === 'out' ? 'Descripción' : 'Descripción (opcional)'}
              value={note}
              onChangeText={setNote}
              placeholder={
                type === 'out' ? 'Ej: bolsas, hielo, movilización' : 'Ej: aporte para iniciar las ventas'
              }
              inputStyle={styles.noteInput}
              multiline
            />
          </Card>

          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar movimiento'}
            loading={save.isPending}
            disabled={!amountValue}
            onPress={() => save.mutate()}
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
  subtitle: { fontSize: 13, color: colors.textMuted },
  section: { gap: spacing.sm },
  smallLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  noteInput: { minHeight: 72, textAlignVertical: 'top', paddingTop: spacing.sm },
});
