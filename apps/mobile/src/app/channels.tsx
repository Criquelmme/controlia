import {
  CHANNEL_TYPES,
  type ChannelType,
  type Shop,
} from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import {
  AtSign,
  ChevronLeft,
  Globe,
  Mail,
  MessageCircle,
  MessageSquare,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, EmptyState, Field, SectionTitle } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, radius, spacing } from '@/theme';

const CHANNEL_META: Record<
  ChannelType,
  { icon: typeof MessageCircle; placeholder: string }
> = {
  whatsapp: { icon: MessageCircle, placeholder: '+56912345678' },
  instagram: { icon: AtSign, placeholder: '@usuario' },
  messenger: { icon: MessageSquare, placeholder: 'nombre de la página' },
  facebook: { icon: Globe, placeholder: 'nombre de la página' },
  email: { icon: Mail, placeholder: 'correo@ejemplo.com' },
};

export default function ChannelsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const token = session?.access_token ?? '';

  const [openType, setOpenType] = useState<ChannelType | null>(null);
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop: Shop | undefined = query.data?.shop;

  function startConnect(type: ChannelType) {
    const existing = shop?.channels.find((channel) => channel.type === type);
    setHandle(existing?.handle ?? '');
    setDisplayName(existing?.displayName ?? '');
    setOpenType(type);
  }

  const save = useMutation({
    mutationFn: () => {
      if (!openType) throw new Error('Selecciona un canal.');
      if (!handle.trim()) throw new Error('Ingresa el contacto del canal.');
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'channel.connect',
        payload: {
          type: openType,
          handle: handle.trim(),
          ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      setOpenType(null);
      setHandle('');
      setDisplayName('');
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos conectar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  const disconnect = useMutation({
    mutationFn: (channelId: string) =>
      sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'channel.disconnect',
        payload: { channelId },
      }),
    onSuccess: (data: ShopResponse) =>
      queryClient.setQueryData(['shop', session?.user.id], data),
    onError: (error) =>
      Alert.alert(
        'No pudimos desconectar',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  function confirmDisconnect(channelId: string, label: string) {
    Alert.alert(
      'Desconectar canal',
      `¿Desconectar ${label}? Dejarás de verlo como canal de comunicación.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desconectar',
          style: 'destructive',
          onPress: () => disconnect.mutate(channelId),
        },
      ],
    );
  }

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
          title="Conectar cuentas"
          subtitle="Conecta WhatsApp, redes sociales y correo para comunicarte con tus clientes."
        />

        {!shop ? (
          <EmptyState title="Cargando…" text="Un momento." />
        ) : (
          <View style={styles.list}>
            {CHANNEL_TYPES.map((item) => {
              const meta = CHANNEL_META[item.id];
              const Icon = meta.icon;
              const connected = shop.channels.find((channel) => channel.type === item.id);
              return (
                <Card key={item.id} style={styles.card}>
                  <View style={styles.row}>
                    <View style={styles.iconBox}>
                      <Icon size={20} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{item.label}</Text>
                      <Text style={styles.meta}>
                        {connected
                          ? connected.displayName ?? connected.handle
                          : 'No conectado'}
                      </Text>
                    </View>
                    {connected ? (
                      <Button
                        label="Desconectar"
                        variant="ghost"
                        onPress={() => confirmDisconnect(connected.id, item.label)}
                      />
                    ) : (
                      <Button
                        label="Conectar"
                        variant="secondary"
                        onPress={() => startConnect(item.id)}
                      />
                    )}
                  </View>

                  {connected ? (
                    <Pressable
                      onPress={() => startConnect(item.id)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${item.label}`}>
                      <Text style={styles.edit}>Editar</Text>
                    </Pressable>
                  ) : null}
                </Card>
              );
            })}
          </View>
        )}

        {openType ? (
          <Card style={styles.form}>
            <Text style={styles.formTitle}>
              Conectar {CHANNEL_TYPES.find((item) => item.id === openType)?.label}
            </Text>
            <Field
              label="Contacto del canal"
              value={handle}
              onChangeText={setHandle}
              placeholder={CHANNEL_META[openType].placeholder}
              autoCapitalize="none"
            />
            <Field
              label="Nombre visible (opcional)"
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Ej: Mi Tienda"
            />
            <View style={styles.formActions}>
              <View style={styles.formButton}>
                <Button
                  label="Cancelar"
                  variant="secondary"
                  onPress={() => setOpenType(null)}
                />
              </View>
              <View style={styles.formButton}>
                <Button
                  label={save.isPending ? 'Guardando…' : 'Guardar'}
                  loading={save.isPending}
                  onPress={() => save.mutate()}
                />
              </View>
            </View>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  list: { gap: spacing.sm },
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  edit: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 13,
    alignSelf: 'flex-start',
  },
  form: { gap: spacing.sm },
  formTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  formActions: { flexDirection: 'row', gap: spacing.sm },
  formButton: { flex: 1 },
});
