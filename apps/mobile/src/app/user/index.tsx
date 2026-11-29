import { useRouter } from 'expo-router';
import { ChevronLeft, ShieldCheck, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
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
import { createUser } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, spacing } from '@/theme';

export default function UsersScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const isOwner = !session?.user.app_metadata?.shop_owner;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!isOwner) {
      Alert.alert('Acceso restringido', 'Solo la administradora puede crear usuarios.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert('Correo inválido', 'Ingresa un correo válido.');
      return;
    }
    if (password.length < 12) {
      Alert.alert('Contraseña corta', 'Debe tener al menos 12 caracteres.');
      return;
    }
    setBusy(true);
    try {
      const result = await createUser(token, email.trim(), password);
      Alert.alert('Acceso creado', `Comparte la contraseña con ${result.user.email} de forma segura.`);
      setEmail('');
      setPassword('');
    } catch (error) {
      Alert.alert(
        'No pudimos crear el acceso',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <Pressable style={styles.back} onPress={() => router.back()}>
            <ChevronLeft size={18} color={colors.primary} />
            <Text style={styles.backText}>Más</Text>
          </Pressable>
          <SectionTitle
            title="Usuarios"
            subtitle="Accesos compartidos para trabajar sobre la misma tienda."
          />

          {isOwner ? (
            <>
              <Card style={styles.notice}>
                <ShieldCheck size={18} color={colors.primaryDark} />
                <Text style={styles.noticeText}>
                  La cuenta creada verá los mismos clientes, productos, pedidos y
                  cobros. No podrá crear otros usuarios.
                </Text>
              </Card>

              <Card style={styles.section}>
                <Field
                  label="Correo electrónico"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="persona@correo.cl"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Field
                  label="Contraseña inicial"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Mínimo 12 caracteres"
                  secureTextEntry
                  autoCapitalize="none"
                />
                <Button
                  label={busy ? 'Creando…' : 'Crear acceso'}
                  loading={busy}
                  onPress={() => void submit()}
                />
              </Card>
            </>
          ) : (
            <Card style={styles.section}>
              <View style={styles.row}>
                <UserPlus size={20} color={colors.textMuted} />
                <Text style={styles.restricted}>
                  Solo la administradora de la tienda puede crear usuarios.
                </Text>
              </View>
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  section: { gap: 2 },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderColor: colors.primarySoft,
  },
  noticeText: { flex: 1, color: colors.primaryDark, fontSize: 13, lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  restricted: { flex: 1, color: colors.textMuted, fontSize: 14, lineHeight: 20 },
});
