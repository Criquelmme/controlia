import { useNetInfo } from '@react-native-community/netinfo';
import { useRouter } from 'expo-router';
import { ArrowUp, ChevronLeft, Sparkles } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Chip, Field, SectionTitle } from '@/components/ui';
import {
  assistantChat,
  assistantTest,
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
import { colors, radius, spacing } from '@/theme';

const PROVIDERS = Object.keys(PROVIDER_LABELS) as AssistantProvider[];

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
  const token = session?.access_token ?? '';
  const [config, setConfig] = useState<AssistantConfig | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([GREETING]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void loadAssistantConfig().then((value) => {
      setConfig(value);
      setEditing(!value);
    });
  }, []);

  useEffect(() => {
    if (config === null) setEditing(true);
  }, [config]);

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
      const response = await assistantChat(
        token,
        config.key,
        config.provider,
        config.model,
        history,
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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <ChevronLeft size={18} color={colors.primary} />
          <Text style={styles.backText}>Más</Text>
        </Pressable>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heading}>Asistente</Text>
            <Text style={styles.subtitle}>
              {PROVIDER_LABELS[config.provider]} · {config.model}
            </Text>
          </View>
          <Pressable onPress={() => setEditing(true)}>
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
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={8}>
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
                style={[
                  styles.bubbleText,
                  message.role === 'user' ? styles.userText : styles.assistantText,
                ]}>
                {message.content}
              </Text>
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

  function selectProvider(next: AssistantProvider) {
    setProvider(next);
    setModel(DEFAULT_MODELS[next]);
  }

  async function test() {
    if (!key.trim()) {
      Alert.alert('Falta la API key', 'Pega la clave de tu proveedor.');
      return;
    }
    setTesting(true);
    try {
      const result = await assistantTest(token, key.trim(), provider, model);
      Alert.alert(
        'Conexión correcta',
        result.models.length
          ? `Modelos disponibles: ${result.models.slice(0, 6).join(', ')}`
          : 'La clave respondió correctamente.',
      );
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
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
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
            <Field
              label="Modelo"
              value={model}
              onChangeText={setModel}
              placeholder={DEFAULT_MODELS[provider]}
              autoCapitalize="none"
            />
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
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
});
