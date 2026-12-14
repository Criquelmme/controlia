import { CURRENCIES, type CurrencyCode, type Shop } from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { Check, ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, SectionTitle } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, radius, spacing } from '@/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const shop: Shop | undefined = query.data?.shop;
  const current = shop?.settings?.currency ?? 'CLP';
  const [selected, setSelected] = useState<CurrencyCode>(current);

  const save = useMutation({
    mutationFn: () =>
      sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'settings.save',
        payload: { currency: selected },
      }),
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      Alert.alert('Guardado', 'La moneda quedó actualizada para toda la tienda.');
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Volver">
          <ChevronLeft size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Configuración</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <SectionTitle
          title="Moneda"
          subtitle="Se usa para mostrar y calcular precios, totales y cobros."
        />

        <Card style={styles.card}>
          {CURRENCIES.map((item) => {
            const active = item.code === selected;
            return (
              <Pressable
                key={item.code}
                style={styles.row}
                accessibilityRole="button"
                onPress={() => setSelected(item.code)}>
                <View style={[styles.radio, active && styles.radioActive]}>
                  {active ? <Check size={14} color={colors.primary} /> : null}
                </View>
                <Text style={[styles.rowLabel, active && styles.rowLabelActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </Card>

        <Button
          label={save.isPending ? 'Guardando…' : 'Guardar moneda'}
          loading={save.isPending}
          disabled={selected === current || save.isPending}
          onPress={() => save.mutate()}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { gap: 2, paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 10 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: colors.primary },
  rowLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text },
  rowLabelActive: { color: colors.primary },
});
