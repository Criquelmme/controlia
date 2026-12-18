import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
import { Button, Card, Field, SectionTitle } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { colors, spacing } from '@/theme';

export default function PurchaseIdeaEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [title, setTitle] = useState('');
  const [quantity, setQuantity] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [notes, setNotes] = useState('');
  const loaded = useRef(false);

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop = query.data?.shop;
  const existing = shop?.purchaseIdeas.find((idea) => idea.id === params.id);
  const matchedSupplier = existing?.supplierId
    ? shop?.suppliers.find((supplier) => supplier.id === existing.supplierId)
    : undefined;

  useEffect(() => {
    if (!existing || loaded.current) return;
    loaded.current = true;
    setTitle(existing.title);
    setQuantity(existing.quantity !== undefined ? String(existing.quantity) : '');
    setEstimatedCost(existing.estimatedCost !== undefined ? String(existing.estimatedCost) : '');
    setNotes(existing.notes);
  }, [existing]);

  const costValue = Number(estimatedCost.replace(/\D/g, '')) || 0;

  const save = useMutation({
    mutationFn: () => {
      if (!title.trim()) throw new Error('Escribe qué necesitas comprar.');
      const hasQuantity = quantity.trim() !== '';
      const quantityValue = Number(quantity.replace(/\D/g, '')) || 0;
      if (hasQuantity && quantityValue < 1) {
        throw new Error('La cantidad debe ser mayor que cero.');
      }
      const hasCost = estimatedCost.trim() !== '';
      const costNumber = Number(estimatedCost.replace(/\D/g, '')) || 0;
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'purchaseIdea.save',
        payload: {
          ...(existing ? { ideaId: existing.id } : {}),
          title: title.trim(),
          notes: notes.trim(),
          ...(hasQuantity ? { quantity: quantityValue } : {}),
          ...(hasCost ? { estimatedCost: costNumber } : {}),
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar la idea',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  const remove = useMutation({
    mutationFn: () => {
      if (!existing) throw new Error('La idea no existe.');
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'purchaseIdea.remove',
        payload: { ideaId: existing.id },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos eliminar la idea',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  function confirmRemove() {
    Alert.alert(
      'Eliminar idea',
      `¿Eliminar "${existing?.title ?? ''}"? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => remove.mutate(),
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.back} onPress={() => router.back()}>
            <Text style={styles.backText}>Volver</Text>
          </Pressable>
          <SectionTitle
            title={existing ? 'Editar idea' : 'Nueva idea de compra'}
            subtitle="Registra qué necesitas comprar. Después puedes asignarle un proveedor desde la lista."
          />

          <Card style={styles.section}>
            <Field
              label="¿Qué necesitas comprar?"
              value={title}
              onChangeText={setTitle}
              placeholder="Ej: Bolsas kraft medianas con asa"
              multiline
              inputStyle={styles.titleInput}
            />
            <Field
              label="Cantidad (opcional)"
              value={quantity}
              onChangeText={(value) => setQuantity(value.replace(/\D/g, ''))}
              placeholder="Ej: 100"
              keyboardType="number-pad"
            />
            <Field
              label="Costo estimado (opcional)"
              value={estimatedCost}
              onChangeText={(value) => setEstimatedCost(value.replace(/\D/g, ''))}
              placeholder="Ej: 45000"
              keyboardType="number-pad"
              hint={estimatedCost.trim() !== '' ? `= ${money(costValue)}` : undefined}
            />
            <Field
              label="Notas (opcional)"
              value={notes}
              onChangeText={setNotes}
              placeholder="Medidas, colores, proveedor sugerido, link…"
              multiline
              inputStyle={styles.notesInput}
            />
          </Card>

          {existing?.supplierId ? (
            <Card style={styles.supplierCard}>
              <Text style={styles.supplierLabel}>Proveedor asignado</Text>
              <Text style={styles.supplierName}>
                {matchedSupplier?.name ?? 'Proveedor no disponible'}
              </Text>
              <Text style={styles.hint}>
                Puedes cambiar o quitar el proveedor desde la lista de ideas.
              </Text>
            </Card>
          ) : null}

          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar idea'}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />
          {existing ? (
            <Button
              label={remove.isPending ? 'Eliminando…' : 'Eliminar idea'}
              variant="danger"
              loading={remove.isPending}
              onPress={confirmRemove}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  section: { gap: spacing.xs },
  titleInput: { minHeight: 64, textAlignVertical: 'top', paddingTop: spacing.sm },
  notesInput: { minHeight: 96, textAlignVertical: 'top', paddingTop: spacing.sm },
  supplierCard: { gap: 2 },
  supplierLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  supplierName: { fontSize: 15, fontWeight: '700', color: colors.text },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
});
