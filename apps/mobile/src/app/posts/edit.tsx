import type { PostAiSuggestion } from '@controlia/domain';
import { useNetInfo } from '@react-native-community/netinfo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image as ImageGlyph, Sparkles } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DateField, todayKey } from '@/components/DateField';
import { Badge, Button, Card, Field, SectionTitle } from '@/components/ui';
import {
  assistantPostReview,
  getShop,
  sendCommand,
  type ShopResponse,
} from '@/lib/api';
import { loadAssistantConfig } from '@/lib/assistant';
import { useAuth } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import { capturePostImage, type PhotoSource } from '@/lib/scan';
import { hasEntitlement } from '@/lib/sync';
import { colors, radius, spacing } from '@/theme';

const CONFIDENCE_LABEL: Record<PostAiSuggestion['confidence'], string> = {
  high: 'Confianza alta',
  medium: 'Confianza media',
  low: 'Confianza baja',
};

export default function PostEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const net = useNetInfo();
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const [text, setText] = useState('');
  const [date, setDate] = useState(todayKey());
  const [image, setImage] = useState<string | null>(null);
  const [ai, setAi] = useState<PostAiSuggestion | null>(null);
  const loaded = useRef(false);

  const query = useQuery({
    queryKey: ['shop', session?.user.id],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });
  const shop = query.data?.shop;
  const existing = shop?.posts.find((post) => post.id === params.id);

  useEffect(() => {
    if (!existing || loaded.current) return;
    loaded.current = true;
    setText(existing.text);
    setDate(existing.date);
    setImage(existing.image ?? null);
    setAi(existing.ai ?? null);
  }, [existing]);

  async function pickImage(source: PhotoSource) {
    let dataUrl: string | null;
    try {
      dataUrl = await capturePostImage(source);
    } catch (error) {
      Alert.alert(
        'No pudimos cargar la imagen',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
      return;
    }
    if (!dataUrl) return;
    setImage(dataUrl);
    setAi(null);
    await runAnalysis(dataUrl);
  }

  const review = useMutation({
    mutationFn: ({
      config,
      text: reviewText,
      date: reviewDate,
      image: reviewImage,
    }: {
      config: NonNullable<Awaited<ReturnType<typeof loadAssistantConfig>>>;
      text: string;
      date: string;
      image: string | null;
    }) =>
      assistantPostReview(token, config.key, config.provider, config.model, {
        text: reviewText,
        date: reviewDate,
        ...(reviewImage ? { image: reviewImage } : {}),
      }),
    onSuccess: (result) => {
      const suggestion: PostAiSuggestion = {
        at: new Date().toISOString(),
        confidence: result.confidence,
      };
      if (result.summary) suggestion.summary = result.summary;
      if (result.textSuggestion) suggestion.textSuggestion = result.textSuggestion;
      if (result.improvements?.length) suggestion.improvements = result.improvements;
      if (result.hashtags.length) suggestion.hashtags = result.hashtags;
      if (result.imageFeedback) suggestion.imageFeedback = result.imageFeedback;
      if (result.recommendedDate) suggestion.recommendedDate = result.recommendedDate;
      if (result.orderAdvice) suggestion.orderAdvice = result.orderAdvice;
      if (result.warnings.length) suggestion.warnings = result.warnings;
      setAi(suggestion);
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos analizar la publicación',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  async function runAnalysis(imageOverride?: string) {
    if (review.isPending) return;
    const currentImage = imageOverride ?? image;
    if (!text.trim() && !currentImage) {
      Alert.alert('Falta contenido', 'Escribe un texto o agrega una imagen para analizar.');
      return;
    }
    if (net.isConnected === false) {
      Alert.alert('Sin conexión', 'El análisis con IA necesita internet.');
      return;
    }
    if (!(await hasEntitlement(token))) {
      Alert.alert(
        'Requiere licencia',
        'El análisis con IA requiere una licencia activa. Actívala en Menú → Licencia y cuenta.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Ver licencia', onPress: () => router.push('/more') },
        ],
      );
      return;
    }
    const config = await loadAssistantConfig();
    if (!config?.key) {
      Alert.alert(
        'Falta configurar la IA',
        'Configura proveedor, modelo y API key en la pantalla Asistente.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Ir a Asistente', onPress: () => router.push('/assistant') },
        ],
      );
      return;
    }
    review.mutate({ config, text: text.trim(), date, image: currentImage });
  }

  function applyAi() {
    if (!ai) return;
    const hashtags = ai.hashtags?.length ? ai.hashtags.join(' ') : '';
    if (ai.textSuggestion) {
      setText(hashtags ? `${ai.textSuggestion}\n\n${hashtags}` : ai.textSuggestion);
    } else if (hashtags) {
      setText((current) => (current.trim() ? `${current.trim()}\n\n${hashtags}` : hashtags));
    }
    if (ai.recommendedDate) setDate(ai.recommendedDate);
  }

  const save = useMutation({
    mutationFn: () => {
      if (!text.trim() && !image) {
        throw new Error('Escribe un texto o agrega una imagen.');
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error('Selecciona una fecha de publicación.');
      }
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'post.save',
        payload: {
          ...(existing ? { postId: existing.id } : {}),
          text: text.trim(),
          ...(image ? { image } : {}),
          date,
          ...(ai ? { ai } : {}),
        },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos guardar la publicación',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  const remove = useMutation({
    mutationFn: () => {
      if (!existing) throw new Error('La publicación no existe.');
      return sendCommand(token, {
        id: Crypto.randomUUID(),
        kind: 'post.remove',
        payload: { postId: existing.id },
      });
    },
    onSuccess: (data: ShopResponse) => {
      queryClient.setQueryData(['shop', session?.user.id], data);
      router.back();
    },
    onError: (error) =>
      Alert.alert(
        'No pudimos eliminar la publicación',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      ),
  });

  function confirmRemove() {
    Alert.alert(
      'Eliminar publicación',
      '¿Eliminar esta publicación? Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => remove.mutate(),
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <Pressable style={styles.back} onPress={() => router.back()}>
            <Text style={styles.backText}>Volver</Text>
          </Pressable>
          <SectionTitle
            title={existing ? 'Editar publicación' : 'Nueva publicación'}
            subtitle="Agrega una imagen, escribe el texto y elige la fecha. La IA puede recomendarte mejoras."
          />

          <Card style={styles.section}>
            <Text style={styles.label}>Imagen</Text>
            {image ? (
              <Image source={{ uri: image }} style={styles.preview} resizeMode="cover" />
            ) : (
              <View style={styles.placeholder}>
                <ImageGlyph size={26} color={colors.textMuted} />
                <Text style={styles.placeholderText}>
                  Sin imagen. Puedes agregar una desde la cámara o galería; al subirla, la IA
                  te sugerirá el texto.
                </Text>
              </View>
            )}
            <View style={styles.imageButtons}>
              <Button
                label="Tomar foto"
                variant="secondary"
                disabled={review.isPending}
                onPress={() => void pickImage('camera')}
              />
              <Button
                label="Elegir imagen"
                variant="secondary"
                disabled={review.isPending}
                onPress={() => void pickImage('library')}
              />
            </View>
            {image ? (
              <Button
                label="Quitar imagen"
                variant="ghost"
                disabled={review.isPending}
                onPress={() => {
                  setImage(null);
                  setAi(null);
                }}
              />
            ) : null}
            <Text style={styles.hint}>
              La imagen se guarda en base64 dentro de la publicación. Al subirla se analiza
              automáticamente con IA para sugerirte el texto y mejoras para RRSS.
            </Text>
          </Card>

          <Card style={styles.section}>
            <Field
              label="Texto"
              value={text}
              onChangeText={setText}
              placeholder="Escribe el texto de tu publicación…"
              multiline
              maxLength={2200}
              inputStyle={styles.textInput}
            />
            <DateField
              label="Fecha de publicación"
              value={date}
              onChange={setDate}
              hint="Tus publicaciones se ordenan por esta fecha (y por su orden manual dentro del mismo día)."
            />
          </Card>

          <Card style={styles.aiCard}>
            <View style={styles.aiHeader}>
              <Sparkles size={18} color={colors.primary} />
              <Text style={styles.aiTitle}>Análisis con IA</Text>
            </View>
            <Text style={styles.hint}>
              Al subir una imagen se analiza automáticamente para proponerte el texto y
              mejoras concretas para redes sociales según lo que se ve en la foto. También
              puedes analizar manualmente tu texto y fecha. Requiere licencia activa y la API
              key configurada en Asistente.
            </Text>
            <Button
              label={review.isPending ? 'Analizando…' : 'Analizar con IA'}
              variant="secondary"
              loading={review.isPending}
              onPress={() => void runAnalysis()}
            />

            {ai ? (
              <View style={styles.aiResult}>
                <View style={styles.aiResultHeader}>
                  <Badge label={CONFIDENCE_LABEL[ai.confidence]} tone="blue" />
                  <Text style={styles.aiWhen}>
                    {formatDate(ai.at.slice(0, 10))}
                  </Text>
                </View>
                {ai.summary ? <Text style={styles.aiSummary}>{ai.summary}</Text> : null}
                {ai.textSuggestion ? (
                  <View style={styles.aiBlock}>
                    <Text style={styles.aiBlockLabel}>Texto sugerido</Text>
                    <Text style={styles.aiBlockText}>{ai.textSuggestion}</Text>
                  </View>
                ) : null}
                {ai.improvements?.length ? (
                  <View style={styles.aiBlock}>
                    <Text style={styles.aiBlockLabel}>Mejoras recomendadas</Text>
                    {ai.improvements.map((improvement, index) => (
                      <Text key={index} style={styles.aiBlockText}>
                        · {improvement}
                      </Text>
                    ))}
                  </View>
                ) : null}
                {ai.hashtags?.length ? (
                  <View style={styles.aiBlock}>
                    <Text style={styles.aiBlockLabel}>Hashtags</Text>
                    <Text style={styles.aiBlockText}>{ai.hashtags.join(' ')}</Text>
                  </View>
                ) : null}
                {ai.imageFeedback ? (
                  <View style={styles.aiBlock}>
                    <Text style={styles.aiBlockLabel}>Imagen</Text>
                    <Text style={styles.aiBlockText}>{ai.imageFeedback}</Text>
                  </View>
                ) : null}
                {ai.recommendedDate ? (
                  <View style={styles.aiBlock}>
                    <Text style={styles.aiBlockLabel}>Fecha recomendada</Text>
                    <Text style={styles.aiBlockText}>{formatDate(ai.recommendedDate)}</Text>
                  </View>
                ) : null}
                {ai.orderAdvice ? (
                  <View style={styles.aiBlock}>
                    <Text style={styles.aiBlockLabel}>Orden y momento</Text>
                    <Text style={styles.aiBlockText}>{ai.orderAdvice}</Text>
                  </View>
                ) : null}
                {ai.warnings?.length ? (
                  <View style={styles.aiBlock}>
                    <Text style={styles.aiBlockLabel}>Advertencias</Text>
                    {ai.warnings.map((warning, index) => (
                      <Text key={index} style={styles.aiWarning}>
                        · {warning}
                      </Text>
                    ))}
                  </View>
                ) : null}
                <Button
                  label="Aplicar sugerencias"
                  variant="secondary"
                  onPress={applyAi}
                />
                <Button
                  label="Descartar análisis"
                  variant="ghost"
                  onPress={() => setAi(null)}
                />
              </View>
            ) : null}
          </Card>

          <Button
            label={save.isPending ? 'Guardando…' : 'Guardar publicación'}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />
          {existing ? (
            <Button
              label={remove.isPending ? 'Eliminando…' : 'Eliminar publicación'}
              variant="danger"
              loading={remove.isPending}
              onPress={confirmRemove}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  back: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  section: { gap: spacing.sm },
  label: { fontSize: 13, fontWeight: '600', color: colors.text },
  preview: {
    width: '100%',
    height: 210,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  placeholderText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 17,
  },
  imageButtons: { gap: spacing.sm },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  textInput: { minHeight: 120, textAlignVertical: 'top', paddingTop: spacing.sm },
  aiCard: { gap: spacing.sm },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  aiTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  aiResult: { gap: spacing.sm, paddingTop: spacing.sm },
  aiResultHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  aiWhen: { fontSize: 11, color: colors.textMuted },
  aiSummary: { fontSize: 14, fontWeight: '600', color: colors.text, lineHeight: 20 },
  aiBlock: { gap: 2 },
  aiBlockLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  aiBlockText: { fontSize: 13, color: colors.text, lineHeight: 19 },
  aiWarning: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
});
