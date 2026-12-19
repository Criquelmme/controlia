import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, EmptyState } from '@/components/ui';
import { colors, spacing } from '@/theme';

export default function InboxScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          style={styles.back}
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Volver">
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Mensajes</Text>
          <Text style={styles.subtitle}>
            Conversaciones con tus clientes por WhatsApp, redes sociales y correo.
          </Text>
        </View>
        <EmptyState
          title="Próximamente"
          text="El inbox bidireccional está en camino. Mientras tanto, conecta tus cuentas para dejar todo listo."
          action={
            <Button
              label="Conectar cuentas"
              onPress={() => router.push('/channels')}
            />
          }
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
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  content: { padding: spacing.lg, gap: spacing.md },
  titleRow: { gap: 4, marginBottom: spacing.xs },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.3,
  },
  subtitle: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
});
