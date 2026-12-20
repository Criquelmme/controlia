import { useNetInfo } from '@react-native-community/netinfo';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowUp, Check, ChevronDown, Copy, Sparkles } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Clipboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, Field, SectionTitle } from '@/components/ui';
import { MenuButton } from '@/components/MenuDrawer';
import {
  assistantChat,
  assistantTest,
  getEntitlement,
  syncShop,
  type AssistantMessage,
  type AssistantProvider,
} from '@/lib/api';
import {
  DEFAULT_MODELS,
  PROVIDER_LABELS,
  clearAssistantConfig,
  loadAssistantConfig,
  saveAssistantConfig,
  type AssistantConfig,
} from '@/lib/assistant';
import { useAuth } from '@/lib/auth';
import { hasEntitlement } from '@/lib/sync';
import { colors, radius, spacing } from '@/theme';

const PROVIDERS = Object.keys(PROVIDER_LABELS) as AssistantProvider[];

type ModelOption = { id: string; vision?: boolean };

const MODEL_OPTIONS: Record<AssistantProvider, ModelOption[]> = {
  openai: [
    { id: 'gpt-4.1-mini', vision: true },
    { id: 'gpt-4.1', vision: true },
    { id: 'gpt-4o-mini', vision: true },
  ],
  openrouter: [
    { id: 'openai/gpt-4.1-mini', vision: true },
    { id: 'google/gemini-2.5-flash', vision: true },
  ],
  groq: [{ id: 'llama-3.3-70b-versatile' }, { id: 'llama-3.1-8b-instant' }],
  deepseek: [
    { id: 'deepseek-flash', vision: true },
    { id: 'deepseek-v4-pro' },
  ],
  mistral: [
    { id: 'mistral-small-latest' },
    { id: 'mistral-large-latest' },
    { id: 'pixtral-large-latest', vision: true },
  ],
  together: [
    { id: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
  ],
};

const SUGGESTIONS = [
  '¿Qué se vendió hoy?',
  '¿Qué productos están bajo stock mínimo?',
  '¿Quién me debe plata?',
  '¿Qué pedidos están pendientes de entrega?',
  'Resumen del mes',
];

const GREETING: AssistantMessage = {
  role: 'assistant',
  content:
    'Hola. Puedo revisar ventas, stock, pedidos, clientes, proveedores y tiendas. ¿Qué quieres saber?',
};

export default function AssistantScreen() {
  const router = useRouter();
  const net = useNetInfo();
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const token = session?.access_token ?? '';
  const [config, setConfig] = useState<AssistantConfig | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([GREETING]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );

  function copyMessage(content: string, index: number) {
    Clipboard.setString(content);
    setCopiedIndex(index);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopiedIndex(null), 1800);
  }

  const entitlement = useQuery({
    queryKey: ['entitlement', session?.user.id],
    queryFn: () => getEntitlement(token),
    enabled: Boolean(token),
  });

  useEffect(() => {
    void loadAssistantConfig().then((value) => {
      setConfig(value);
      setEditing(!value);
    });
  }, []);

  useEffect(() => {
    if (config === null) setEditing(true);
  }, [config]);

  async function syncBeforeAnswer() {
    // El asistente lee la tienda del servidor; subimos los cambios locales
    // pendientes para que vea la información actualizada.
    if (!(await hasEntitlement(token))) return;
    try {
      const result = await syncShop(token);
      queryClient.setQueryData(['shop', session?.user.id], {
        version: result.version,
        shop: result.shop,
      });
    } catch {
      // Si no se puede sincronizar, el asistente responde con lo último del servidor.
    }
  }

  async function send(text: string) {
    if (!config || busy || !text.trim()) return;
    if (net.isConnected === false) {
      Alert.alert('Sin conexión', 'El asistente necesita internet.');
      return;
    }
    const userMessage: AssistantMessage = { role: 'user', content: text.trim() };
    const history = [...messages, userMessage];
    setMessages(history);
    setInput('');
    setBusy(true);
    try {
      await syncBeforeAnswer();
      // La API acepta como máximo 30 mensajes por consulta; el saludo inicial
      // cuenta, así que enviamos solo los últimos 30 para no fallar tras
      // varias preguntas en la misma conversación.
      const response = await assistantChat(
        token,
        config.key,
        config.provider,
        config.model,
        history.slice(-30),
      );
      setMessages([
        ...history,
        {
          role: 'assistant',
          content: response.answer || 'No obtuve una respuesta. Intenta reformular.',
        },
      ]);
    } catch (error) {
      setMessages(history);
      Alert.alert(
        'El asistente no respondió',
        error instanceof Error ? error.message : 'Intenta nuevamente.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (config === undefined) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (editing || !config) {
    return (
      <AssistantSetup
        initial={config}
        token={token}
        onCancel={config ? () => setEditing(false) : undefined}
        onSaved={(value) => {
          setConfig(value.key ? value : null);
          setEditing(!value.key);
        }}
      />
    );
  }

  if (entitlement.data && !entitlement.data.active) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <Card style={styles.section}>
            <Text style={styles.heading}>Función con licencia</Text>
            <Text style={styles.hint}>
              La IA con tu propia API key requiere una licencia activa. Actívala
              en Menú → Licencia y cuenta.
            </Text>
            <Button label="Ver licencia" onPress={() => router.push('/more')} />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <MenuButton />
          <View style={{ flex: 1 }}>
            <Text style={styles.heading}>Asistente</Text>
            <Text style={styles.subtitle}>
              {PROVIDER_LABELS[config.provider]} · {config.model}
            </Text>
          </View>
          <Pressable onPress={() => setEditing(true)} accessibilityRole="button">
            <Text style={styles.link}>Configurar</Text>
          </Pressable>
        </View>
      </View>

      {net.isConnected === false ? (
        <View style={styles.offline}>
          <Text style={styles.offlineText}>
            Sin conexión. El asistente necesita internet; los datos siguen
            disponibles en las otras pestañas.
          </Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        <ScrollView contentContainerStyle={styles.chat}>
          <View style={styles.notice}>
            <Sparkles size={15} color={colors.primaryDark} />
            <Text style={styles.noticeText}>
              Solo lectura. Teléfonos y correos de clientes se envían enmascarados.
            </Text>
          </View>

          {messages.map((message, index) => (
            <View
              key={`${message.role}-${index}`}
              style={[
                styles.bubble,
                message.role === 'user' ? styles.userBubble : styles.assistantBubble,
              ]}>
              <Text
                selectable
                style={[
                  styles.bubbleText,
                  message.role === 'user' ? styles.userText : styles.assistantText,
                ]}>
                {message.content}
              </Text>
              {message.role === 'assistant' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copiar respuesta"
                  hitSlop={8}
                  style={styles.copyButton}
                  onPress={() => copyMessage(message.content, index)}>
                  {copiedIndex === index ? (
                    <Check size={14} color={colors.primary} />
                  ) : (
                    <Copy size={14} color={colors.textMuted} />
                  )}
                  <Text
                    style={[
                      styles.copyLabel,
                      copiedIndex === index && { color: colors.primary },
                    ]}>
                    {copiedIndex === index ? 'Copiado' : 'Copiar'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ))}

          {messages.length === 1 ? (
            <View style={styles.suggestions}>
              {SUGGESTIONS.map((suggestion) => (
                <Chip
                  key={suggestion}
                  label={suggestion}
                  onPress={() => void send(suggestion)}
                />
              ))}
            </View>
          ) : null}

          {busy ? (
            <View style={styles.thinking}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.thinkingText}>Consultando tu tienda…</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.inputBar}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Pregunta sobre tu tienda…"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            multiline
            maxLength={1000}
          />
          <Pressable
            style={[styles.send, (!input.trim() || busy) && styles.sendDisabled]}
            onPress={() => void send(input)}
            disabled={!input.trim() || busy}>
            <ArrowUp size={20} color={colors.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AssistantSetup({
  initial,
  token,
  onCancel,
  onSaved,
}: {
  initial: AssistantConfig | null;
  token: string;
  onCancel?: () => void;
  onSaved: (config: AssistantConfig) => void;
}) {
  const [provider, setProvider] = useState<AssistantProvider>(
    initial?.provider ?? 'openai',
  );
  const [model, setModel] = useState(initial?.model ?? DEFAULT_MODELS.openai);
  const [key, setKey] = useState(initial?.key ?? '');
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [customModel, setCustomModel] = useState(
    initial ? !MODEL_OPTIONS[initial.provider].some((item) => item.id === initial.model) : false,
  );
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const insets = useSafeAreaInsets();

  const modelOptions: ModelOption[] = [
    ...MODEL_OPTIONS[provider],
    ...fetchedModels
      .filter((id) => !MODEL_OPTIONS[provider].some((item) => item.id === id))
      .map((id) => ({ id })),
  ];

  function selectProvider(next: AssistantProvider) {
    setProvider(next);
    setModel(DEFAULT_MODELS[next]);
    setCustomModel(false);
    setFetchedModels([]);
  }

  function selectModel(id: string) {
    setModel(id);
    setCustomModel(false);
    setPickerOpen(false);
  }

  async function test() {
    if (!key.trim()) {
      Alert.alert('Falta la API key', 'Pega la clave de tu proveedor.');
      return;
    }
    setTesting(true);
    try {
      const result = await assistantTest(token, key.trim(), provider, model);
      if (result.models.length) {
        setFetchedModels(result.models);
        setPickerOpen(true);
      } else {
        Alert.alert('Conexión correcta', 'La clave respondió correctamente.');
      }
    } catch (error) {
      Alert.alert(
        'No pudimos conectar',
        error instanceof Error ? error.message : 'Revisa la clave y el modelo.',
      );
    } finally {
      setTesting(false);
    }
  }

  async function save() {
    if (!key.trim()) {
      Alert.alert('Falta la API key', 'Pega la clave de tu proveedor.');
      return;
    }
    if (!model.trim()) {
      Alert.alert('Falta el modelo', 'Ingresa el identificador del modelo.');
      return;
    }
    setSaving(true);
    try {
      const config: AssistantConfig = {
        provider,
        model: model.trim(),
        key: key.trim(),
      };
      await saveAssistantConfig(config);
      onSaved(config);
    } finally {
      setSaving(false);
    }
  }

  async function forget() {
    await clearAssistantConfig();
    onSaved({ provider: 'openai', model: DEFAULT_MODELS.openai, key: '' });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding">
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <SectionTitle
            title="Configura tu asistente"
            subtitle="Usa tu propia API key. Se guarda cifrada en el dispositivo y viaja solo por HTTPS; la API no la conserva."
          />

          <Card style={styles.section}>
            <Text style={styles.fieldLabel}>Proveedor</Text>
            <View style={styles.chips}>
              {PROVIDERS.map((id) => (
                <Chip
                  key={id}
                  label={PROVIDER_LABELS[id]}
                  active={provider === id}
                  onPress={() => selectProvider(id)}
                />
              ))}
            </View>
            <Text style={styles.fieldLabel}>Modelo</Text>
            <Pressable style={styles.select} onPress={() => setPickerOpen(true)}>
              <Text style={styles.selectValue}>
                {customModel ? 'Otro modelo (personalizado)' : model}
              </Text>
              <ChevronDown size={16} color={colors.textMuted} />
            </Pressable>
            {customModel ? (
              <Field
                label="Identificador del modelo"
                value={model}
                onChangeText={setModel}
                placeholder={DEFAULT_MODELS[provider]}
                autoCapitalize="none"
              />
            ) : null}
            <Field
              label="API key del proveedor"
              value={key}
              onChangeText={setKey}
              placeholder="sk-…"
              secureTextEntry
              autoCapitalize="none"
            />
            <Text style={styles.hint}>
              La clave se usa por request y no se guarda en la base de datos ni en
              los registros del servidor.
            </Text>
          </Card>

          <Button
            label={testing ? 'Probando…' : 'Probar conexión'}
            variant="secondary"
            loading={testing}
            onPress={() => void test()}
          />
          <Button
            label={saving ? 'Guardando…' : 'Comenzar'}
            loading={saving}
            onPress={() => void save()}
          />
          {onCancel ? (
            <Button label="Volver al chat" variant="ghost" onPress={onCancel} />
          ) : null}
          {initial ? (
            <Button
              label="Olvidar clave en este dispositivo"
              variant="ghost"
              onPress={() => void forget()}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPickerOpen(false)}>
          <Pressable
            style={[styles.sheet, { paddingBottom: spacing.lg + insets.bottom }]}
            onPress={(event) => event.stopPropagation()}>
            <Text style={styles.sheetTitle}>
              Modelo · {PROVIDER_LABELS[provider]}
            </Text>
            <Text style={styles.sheetHint}>
              {fetchedModels.length
                ? 'Conexión correcta. Elige un modelo de la lista del proveedor; los marcados con “visión” aceptan fotos.'
                : 'Los marcados con “visión” aceptan fotos para el escaneo.'}
            </Text>
            <ScrollView style={styles.sheetList} keyboardShouldPersistTaps="handled">
              {modelOptions.map((option) => (
                <Pressable
                  key={option.id}
                  style={styles.option}
                  onPress={() => selectModel(option.id)}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionText}>{option.id}</Text>
                    {option.vision ? (
                      <Text style={styles.optionMeta}>visión · puede leer fotos</Text>
                    ) : null}
                  </View>
                  {!customModel && model === option.id ? (
                    <Check size={18} color={colors.primary} />
                  ) : null}
                </Pressable>
              ))}
              <Pressable
                style={styles.option}
                onPress={() => {
                  setCustomModel(true);
                  setPickerOpen(false);
                }}>
                <Text style={[styles.optionText, { color: colors.primary }]}>
                  Otro modelo…
                </Text>
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heading: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  subtitle: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  link: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  offline: {
    backgroundColor: colors.amberSoft,
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
  },
  offlineText: { color: '#93370D', fontSize: 12, textAlign: 'center' },
  chat: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xl },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  noticeText: { color: colors.primaryDark, fontSize: 12, flex: 1 },
  bubble: {
    maxWidth: '88%',
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.primary },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  bubbleText: { fontSize: 15, lineHeight: 21 },
  userText: { color: colors.white },
  assistantText: { color: colors.text },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 4,
    marginTop: 6,
    paddingVertical: 2,
  },
  copyLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: spacing.sm },
  thinkingText: { color: colors.textMuted, fontSize: 13 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    maxHeight: 110,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingTop: 11,
    fontSize: 15,
    color: colors.text,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.4 },
  section: { gap: 2 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    marginBottom: spacing.md,
  },
  selectValue: { color: colors.text, fontSize: 15, flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    maxHeight: '78%',
  },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  sheetHint: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
    marginBottom: spacing.sm,
  },
  sheetList: { maxHeight: 380 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionText: { fontSize: 15, color: colors.text, fontWeight: '600' },
  optionMeta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
