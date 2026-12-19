import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Field, SectionTitle } from '@/components/ui';
import { getEntitlement, redeemLicense, syncShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { invalidateEntitlement } from '@/lib/sync';
import { colors, spacing } from '@/theme';

export default function AccountScreen() {
  const { session, signOut, configured } = useAuth();
  const router = useRouter();
  const token = session?.access_token ?? '';
  const queryClient = useQueryClient();
  const [code, setCode] = useState('');

  const entitlement = useQuery({
    queryKey: ['entitlement', session?.user.id],
    queryFn: () => getEntitlement(token),
    enabled: Boolean(token),
  });

  const redeem = useMutation({
    mutationFn: () => redeemLicense(token, code.trim()),
    onSuccess: (data) => {
      queryClient.setQueryData(['entitlement', session?.user.id], data);
      invalidateEntitlement();
      setCode('');
      Alert.alert(
        'Licencia activada',
        'La sincronización automática y la IA quedaron habilitadas.',
      );
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos activar',
        error instanceof Error ? error.message : 'Revisa el código e intenta nuevamente.',
      ),
  });

  const sync = useMutation({
    mutationFn: () => syncShop(token),
    onSuccess: (data) => {
      queryClient.setQueryData(['shop', session?.user.id], {
        version: data.version,
        shop: data.shop,
      });
      if (data.failed.length) {
        Alert.alert(
          'Sincronizado con avisos',
          data.failed
            .slice(0, 3)
            .map((item) => `• ${item.error}`)
            .join('\n'),
        );
      } else {
        Alert.alert('Sincronizado', 'Tus datos quedaron respaldados.');
      }
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos sincronizar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          style={styles.back}
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Volver">
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <SectionTitle
          title="Licencia y cuenta"
          subtitle="Sincronización, respaldo y datos de tu sesión."
        />

        <Card style={styles.card}>
          <View style={styles.syncHeader}>
            <Text style={styles.label}>Sincronización</Text>
            <Text
              style={[
                styles.badge,
                entitlement.data?.active ? styles.badgeOn : styles.badgeOff,
              ]}>
              {entitlement.isLoading
                ? '…'
                : entitlement.data?.active
                  ? 'Activa'
                  : 'Inactiva'}
            </Text>
          </View>
          <Text style={styles.value}>
            {entitlement.data?.active ? 'Respaldo automático' : 'Solo en este teléfono'}
          </Text>
          <Text style={styles.hint}>
            {entitlement.data?.active
              ? 'Los cambios se sincronizan al abrir la app y al volver a primer plano.'
              : 'Activa una licencia para respaldar la tienda y usarla en varios dispositivos. La IA propia también requiere licencia.'}
          </Text>
          {entitlement.data?.active ? (
            <Button
              label={sync.isPending ? 'Sincronizando…' : 'Sincronizar ahora'}
              variant="secondary"
              loading={sync.isPending}
              onPress={() => sync.mutate()}
            />
          ) : (
            <>
              <Field
                label="Código de licencia"
                value={code}
                onChangeText={setCode}
                placeholder="CONTROLIA-TEST-2026"
                autoCapitalize="characters"
              />
              <Button
                label={redeem.isPending ? 'Activando…' : 'Activar licencia'}
                loading={redeem.isPending}
                disabled={!code.trim()}
                onPress={() => redeem.mutate()}
              />
            </>
          )}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.label}>Sesión</Text>
          <Text style={styles.value}>{session?.user.email ?? 'Sin sesión'}</Text>
          <Text style={styles.hint}>
            {configured ? 'Supabase configurado' : 'Supabase sin configurar'}
          </Text>
        </Card>

        <Card style={[styles.card, styles.danger]}>
          <Text style={styles.label}>Reiniciar app</Text>
          <Text style={styles.hint}>
            Deja la tienda en cero en este teléfono y en el servidor. Tu cuenta y tu
            licencia se mantienen.
          </Text>
          <Pressable
            style={styles.menuRow}
            accessibilityRole="button"
            onPress={() => router.push('/reset')}>
            <RotateCcw size={18} color={colors.red} />
            <Text style={[styles.menuLabel, { color: colors.red }]}>
              Borrar todos los datos
            </Text>
            <ChevronRight size={16} color={colors.red} />
          </Pressable>
        </Card>

        <View style={styles.actions}>
          <Button label="Cerrar sesión" variant="secondary" onPress={() => void signOut()} />
          <Text style={styles.version}>Controlia 0.1.0</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  card: { gap: 4 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  menuLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  danger: { borderColor: colors.red, backgroundColor: colors.redSoft },
  label: { fontSize: 12, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.6 },
  syncHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  badgeOn: { backgroundColor: colors.greenSoft, color: colors.green },
  badgeOff: { backgroundColor: colors.amberSoft, color: colors.amber },
  value: { fontSize: 16, fontWeight: '600', color: colors.text },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  actions: { marginTop: spacing.sm, gap: spacing.md },
  version: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
});
