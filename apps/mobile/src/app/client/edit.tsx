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

type Form = {
  name: string;
  phone: string;
  email: string;
  address: string;
  taxId: string;
  notes: string;
};

const emptyForm: Form = {
  name: '',
  phone: '',
  email: '',
  address: '',
  taxId: '',
  notes: '',
};

export default function ClientEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [form, setForm] = useState<Form>(emptyForm);

  const shopQuery = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const existing = shopQuery.data?.shop.clients.find((client) => client.id === id);

  useEffect(() => {
    if (!existing) return;
    setForm({
      name: existing.name,
      phone: existing.phone,
      email: existing.email ?? '',
      address: existing.address ?? '',
      taxId: existing.taxId ?? '',
      notes: existing.notes,
    });
  }, [existing?.id]);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const save = useMutation({
    mutationFn: () => {
      if (!form.name.trim()) throw new Error('Ingresa el nombre del cliente.');
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'client.save',
        payload: {
          ...(existing ? { clientId: existing.id } : {}),
          ...form,
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar',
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
              {existing ? 'Editar cliente' : 'Nuevo cliente'}
            </Text>
          </View>

          <Card style={styles.section}>
            <Field
              label="Nombre completo"
              value={form.name}
              onChangeText={(value) => set('name', value)}
              placeholder="Camila González"
              autoCapitalize="words"
            />
            <Field
              label="Teléfono"
              value={form.phone}
              onChangeText={(value) => set('phone', value)}
              keyboardType="phone-pad"
              placeholder="+56 9 1234 5678"
            />
            <Field
              label="Correo"
              value={form.email}
              onChangeText={(value) => set('email', value)}
              keyboardType="email-address"
            />
            <Field
              label="Dirección"
              value={form.address}
              onChangeText={(value) => set('address', value)}
              autoCapitalize="words"
            />
            <Field
              label="RUT"
              value={form.taxId}
              onChangeText={(value) => set('taxId', value)}
            />
            <Field
              label="Observaciones"
              value={form.notes}
              onChangeText={(value) => set('notes', value)}
              multiline
              inputStyle={styles.multiline}
            />
          </Card>

          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar cliente'}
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
  multiline: { minHeight: 84, textAlignVertical: 'top', paddingTop: 12 },
});
