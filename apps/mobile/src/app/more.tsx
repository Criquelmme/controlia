import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, KeyRound, Lightbulb, Link2, Package, RotateCcw, Settings, Sparkles, Store, Tags, TrendingUp, Truck, UserPlus, Users, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Field, SectionTitle } from '@/components/ui';
import { API_URL, getEntitlement, redeemLicense, syncShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { invalidateEntitlement } from '@/lib/sync';
import { colors, spacing } from '@/theme';

export default function MoreScreen() {
  const { session, signOut, configured } = useAuth();
  const router = useRouter();
  const isOwner = !session?.user.app_metadata?.shop_owner;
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
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Volver">
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <SectionTitle title="Más" subtitle="Cuenta, configuración y estado de la app." />

        <Card style={styles.menu}>
          <Pressable style={styles.menuRow} onPress={() => router.push('/settings')}>
            <Settings size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Configuración</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/assistant')}>
            <Sparkles size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Asistente con IA</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/channels')}>
            <Link2 size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Conectar cuentas</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/password')}>
            <KeyRound size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Cambiar contraseña</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/client')}>
            <Users size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Clientes</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/supply')}>
            <Package size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Encargos</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/suppliers')}>
            <Truck size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Proveedores</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/purchase-ideas')}>
            <Lightbulb size={18} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.menuLabel}>Ideas de compra</Text>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>
                Qué comprar y a qué proveedor asignarlo
              </Text>
            </View>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/cash')}>
            <Wallet size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Caja del negocio</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/sales')}>
            <TrendingUp size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Ventas por día</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/store')}>
            <Store size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Tiendas y sucursales</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/category')}>
            <Tags size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Categorías y atributos</Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          {isOwner ? (
            <>
              <View style={styles.divider} />
              <Pressable style={styles.menuRow} onPress={() => router.push('/user')}>
                <UserPlus size={18} color={colors.primary} />
                <Text style={styles.menuLabel}>Usuarios y accesos</Text>
                <ChevronRight size={16} color={colors.textMuted} />
              </Pressable>
            </>
          ) : null}
        </Card>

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

        <Card style={styles.card}>
          <Text style={styles.label}>API</Text>
          <Text style={styles.value}>{API_URL}</Text>
          <Text style={styles.hint}>
            En un dispositivo físico usa la IP LAN de tu computador.
          </Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.label}>Versión</Text>
          <Text style={styles.value}>Controlia 0.1.0</Text>
          <Text style={styles.hint}>Lectura offline incluida con los últimos datos sincronizados.</Text>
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
  menu: { paddingVertical: spacing.sm, gap: 0 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  menuLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  danger: { borderColor: colors.red, backgroundColor: colors.redSoft },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: 30,
  },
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
  actions: { marginTop: spacing.sm },
});
