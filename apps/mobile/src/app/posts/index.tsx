import { orderedPosts, type Shop } from '@controlia/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { ArrowDown, ArrowUp, Image as ImageGlyph, Pencil } from 'lucide-react-native';
import { useMemo } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState, SectionTitle } from '@/components/ui';
import { getShop, sendCommand, type ShopResponse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

export default function PostsScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = session?.access_token ?? '';

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop: Shop | undefined = query.data?.shop;
  const posts = useMemo(() => (shop ? orderedPosts(shop) : []), [shop]);

  const move = useMutation({
    mutationFn: ({
      postId,
      direction,
    }: {
      postId: string;
      direction: 'up' | 'down';
    }) =>
      sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'post.move',
        payload: { postId, direction },
      }),
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos mover la publicación',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  function openEdit(id: string) {
    router.push({ pathname: '/posts/edit', params: { id } });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Text style={styles.backText}>Volver</Text>
        </Pressable>
        <SectionTitle
          title="Publicaciones"
          subtitle="Planifica tus publicaciones de redes sociales y mantén su orden por fecha."
        />

        <Button label="Nueva publicación" onPress={() => router.push('/posts/edit')} />

        {query.isLoading && !shop ? (
          <EmptyState title="Cargando publicaciones…" text="Un momento." />
        ) : !posts.length ? (
          <EmptyState
            title="Aún no tienes publicaciones"
            text="Agrega una imagen, escribe el texto y elige la fecha. La IA te recomienda mejoras antes de publicar."
            action={
              <Button
                label="Crear primera publicación"
                onPress={() => router.push('/posts/edit')}
              />
            }
          />
        ) : (
          <>
            <Text style={styles.summary}>
              {posts.length} {posts.length === 1 ? 'publicación' : 'publicaciones'} ·
              ordenadas por fecha
            </Text>
            <View style={styles.list}>
              {posts.map((post) => {
                const sameDay = posts.filter((item) => item.date === post.date);
                const index = sameDay.findIndex((item) => item.id === post.id);
                const canUp = index > 0;
                const canDown = index < sameDay.length - 1;
                const pending = move.isPending;
                return (
                  <Card key={post.id} style={styles.card}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => openEdit(post.id)}
                      style={styles.main}>
                      {post.image ? (
                        <Image source={{ uri: post.image }} style={styles.thumb} />
                      ) : (
                        <View style={[styles.thumb, styles.thumbEmpty]}>
                          <ImageGlyph size={22} color={colors.textMuted} />
                        </View>
                      )}
                      <View style={styles.body}>
                        <View style={styles.badgeRow}>
                          <Badge label={formatDate(post.date)} tone="blue" />
                          {post.ai ? (
                            <Badge label="Análisis IA" tone="neutral" />
                          ) : null}
                        </View>
                        <Text style={styles.postText} numberOfLines={3}>
                          {post.text || 'Publicación solo con imagen'}
                        </Text>
                      </View>
                    </Pressable>
                    <View style={styles.actions}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Subir publicación del ${formatDate(post.date)}`}
                        disabled={!canUp || pending}
                        onPress={() =>
                          move.mutate({ postId: post.id, direction: 'up' })
                        }
                        style={[styles.action, (!canUp || pending) && styles.actionOff]}>
                        <ArrowUp size={15} color={colors.primary} />
                        <Text style={styles.actionText}>Subir</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Bajar publicación del ${formatDate(post.date)}`}
                        disabled={!canDown || pending}
                        onPress={() =>
                          move.mutate({ postId: post.id, direction: 'down' })
                        }
                        style={[
                          styles.action,
                          (!canDown || pending) && styles.actionOff,
                        ]}>
                        <ArrowDown size={15} color={colors.primary} />
                        <Text style={styles.actionText}>Bajar</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => openEdit(post.id)}
                        style={styles.action}>
                        <Pencil size={15} color={colors.textMuted} />
                        <Text style={styles.actionSecondary}>Editar</Text>
                      </Pressable>
                    </View>
                  </Card>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  summary: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  list: { gap: spacing.sm },
  card: { gap: spacing.sm },
  main: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  body: { flex: 1, gap: 4 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  postText: { fontSize: 14, fontWeight: '600', color: colors.text, lineHeight: 20 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 },
  actionOff: { opacity: 0.35 },
  actionText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  actionSecondary: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
});
