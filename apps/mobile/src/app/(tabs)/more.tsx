import { useRouter } from 'expo-router';
import { ChevronRight, Package, Sparkles, Store, Tags, UserPlus, Users } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, SectionTitle } from '@/components/ui';
import { API_URL } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, spacing } from '@/theme';

export default function MoreScreen() {
  const { session, signOut, configured } = useAuth();
  const router = useRouter();
  const isOwner = !session?.user.app_metadata?.shop_owner;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionTitle title="Más" subtitle="Cuenta, configuración y estado de la app." />

        <Card style={styles.menu}>
          <Pressable style={styles.menuRow} onPress={() => router.push('/assistant')}>
            <Sparkles size={18} color={colors.primary} />
            <Text style={styles.menuLabel}>Asistente con IA</Text>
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
  card: { gap: 4 },
  menu: { paddingVertical: spacing.sm, gap: 0 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  menuLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: 30,
  },
  label: { fontSize: 12, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.6 },
  value: { fontSize: 16, fontWeight: '600', color: colors.text },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  actions: { marginTop: spacing.sm },
});
