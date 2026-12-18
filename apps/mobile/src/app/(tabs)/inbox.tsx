import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, EmptyState, SectionTitle } from '@/components/ui';
import { SellFab } from '@/components/SellFab';
import { colors, spacing } from '@/theme';

export default function InboxScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionTitle
          title="Mensajes"
          subtitle="Conversaciones con tus clientes por WhatsApp, redes sociales y correo."
        />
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
      <SellFab />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
});
