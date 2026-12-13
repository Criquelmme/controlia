import { useRouter } from 'expo-router';
import { AlertTriangle, ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RESET_CONFIRM_WORD, isResetConfirmed } from '@controlia/domain';
import { Button, Card, Field, SectionTitle } from '@/components/ui';
import { activeOwnerId, resetShop } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { resetLocalShop } from '@/lib/local-shop';
import { persister } from '@/lib/query';
import { colors, radius, spacing } from '@/theme';

const CONFIRM_WORD = RESET_CONFIRM_WORD;

const DELETED = [
  'La tienda de este teléfono: productos, stock, pedidos, pagos, clientes, proveedores y tiendas.',
  'Los cambios que aún no se habían sincronizado.',
  'Las fotos guardadas en el dispositivo.',
  'El documento de la tienda y las fotos guardadas en el servidor.',
  'La caché de lectura offline.',
];

export default function ResetScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);

  const confirmed = isResetConfirmed(word);

  async function run() {
    const token = session?.access_token ?? '';
    const owner = activeOwnerId() ?? session?.user.id ?? '';
    if (!token || !owner) {
      Alert.alert('Sin sesión', 'Vuelve a iniciar sesión para reiniciar la app.');
      return;
    }
    setBusy(true);
    try {
      // Primero el servidor: si falla, el teléfono queda intacto.
      await resetShop(token);
      resetLocalShop(owner);
      queryClient.clear();
      try {
        await persister.removeClient();
      } catch {
        // Si falla, la caché igual se limpió en memoria.
      }
      setWord('');
      Alert.alert(
        'App reiniciada',
        'La tienda quedó en cero en este teléfono y en el servidor.',
        [{ text: 'Entendido', onPress: () => router.replace('/') }],
      );
    } catch (error) {
      Alert.alert(
        'No pudimos reiniciar',
        error instanceof Error
          ? error.message
          : 'Revisa tu conexión e intenta nuevamente. No se borró nada.',
      );
    } finally {
      setBusy(false);
    }
  }

  function askFinal() {
    Alert.alert(
      'Última confirmación',
      'Se borrará la tienda completa, en este teléfono y en el servidor. No se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Borrar todo', style: 'destructive', onPress: () => void run() },
      ],
    );
  }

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
        <Text style={styles.headerTitle}>Reiniciar app</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionTitle
          title="Dejar la tienda en cero"
          subtitle="Borra los datos de este teléfono y del servidor. Tu cuenta y tu licencia se mantienen."
        />

        <Card style={styles.warning}>
          <View style={styles.warningRow}>
            <AlertTriangle size={18} color={colors.red} />
            <Text style={styles.warningText}>
              Esta acción es irreversible. No hay forma de recuperar los datos borrados.
            </Text>
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.label}>Se borrará</Text>
          {DELETED.map((item) => (
            <View key={item} style={styles.bulletRow}>
              <View style={styles.bullet} />
              <Text style={styles.bulletText}>{item}</Text>
            </View>
          ))}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.label}>Confirmación</Text>
          <Text style={styles.hint}>
            Escribe {CONFIRM_WORD} para habilitar el botón. Después se pedirá una última
            confirmación.
          </Text>
          <Field
            label={`Escribe ${CONFIRM_WORD}`}
            value={word}
            onChangeText={setWord}
            placeholder={CONFIRM_WORD}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Button
            label={busy ? 'Borrando…' : 'Borrar todo y reiniciar'}
            variant="danger"
            loading={busy}
            disabled={!confirmed || busy}
            onPress={askFinal}
          />
        </Card>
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
  card: { gap: spacing.sm },
  warning: { backgroundColor: colors.redSoft, borderColor: colors.red },
  warningRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  warningText: { flex: 1, fontSize: 13, color: colors.red, lineHeight: 19, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '700', color: colors.text },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.textMuted,
    marginTop: 7,
  },
  bulletText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 19 },
});
