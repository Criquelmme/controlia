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
import { Button, Card, Field } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, spacing } from '@/theme';

export default function CategoryEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [name, setName] = useState('');
  const [attributesText, setAttributesText] = useState('');

  const shopQuery = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const existing = shopQuery.data?.shop.categories.find((category) => category.id === id);

  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setAttributesText(existing.attributes.join(', '));
  }, [existing?.id]);

  function applyShopResponse(data: ShopResponse) {
    queryClient.setQueryData(['shop', session?.user.id], data);
    router.back();
  }

  const save = useMutation({
    mutationFn: () => {
      if (!name.trim()) throw new Error('Ingresa el nombre de la categoría.');
      const attributes = attributesText
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'category.save',
        payload: {
          ...(existing ? { categoryId: existing.id } : {}),
          name: name.trim(),
          attributes,
        },
      });
    },
    onSuccess: applyShopResponse,
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  const archive = useMutation({
    mutationFn: () =>
      sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'category.archive',
        payload: { categoryId: existing?.id },
      }),
    onSuccess: applyShopResponse,
    onError: (error) =>
      Alert.alert(
        'No pudimos archivar',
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
            <Text style={styles.heading}>
              {existing ? 'Editar categoría' : 'Nueva categoría'}
            </Text>
          </View>

          <Card style={styles.section}>
            <Field
              label="Nombre"
              value={name}
              onChangeText={setName}
              placeholder="Ropa, Bebidas, Electrónica…"
              autoCapitalize="words"
            />
            <Field
              label="Atributos"
              value={attributesText}
              onChangeText={setAttributesText}
              placeholder="Talla, Color"
              hint="Sepáralos con coma. Se pedirán al crear un producto de esta categoría."
              autoCapitalize="words"
            />
          </Card>

          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar categoría'}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />

          {existing ? (
            <Button
              label={archive.isPending ? 'Archivando…' : 'Archivar categoría'}
              variant="ghost"
              loading={archive.isPending}
              onPress={() =>
                Alert.alert(
                  'Archivar categoría',
                  'Solo se puede archivar si ningún producto la está usando.',
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Archivar',
                      style: 'destructive',
                      onPress: () => archive.mutate(),
                    },
                  ],
                )
              }
            />
          ) : null}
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
  section: { gap: 2 },
});
