import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { colors, radius, spacing } from '@/theme';

const SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? '';
const HOST = process.env.EXPO_PUBLIC_TURNSTILE_HOST ?? 'localhost';

/**
 * Turnstile corre en un navegador, así que en la app se muestra dentro de un
 * WebView. El token dura 5 minutos y es de un solo uso: se pide uno nuevo en
 * cada envío.
 *
 * Sin `EXPO_PUBLIC_TURNSTILE_SITE_KEY` devuelve un token vacío (desarrollo);
 * el servidor solo exige captcha cuando tiene `TURNSTILE_SECRET_KEY`.
 */
function html(): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<style>
  html, body { margin: 0; padding: 0; background: transparent; }
  body { display: flex; align-items: center; justify-content: center; min-height: 100vh; }
  #widget { min-height: 65px; }
</style>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>
</head>
<body>
<div id="widget"></div>
<script>
(function () {
  function post(payload) {
    try { window.ReactNativeWebView.postMessage(JSON.stringify(payload)); } catch (e) {}
  }
  var tries = 0;
  function start() {
    if (!window.turnstile) {
      if (++tries > 120) {
        post({ type: 'error', message: 'No pudimos cargar la verificación.' });
        return;
      }
      return setTimeout(start, 100);
    }
    window.turnstile.render('#widget', {
      sitekey: '${SITE_KEY}',
      theme: 'auto',
      language: 'es',
      callback: function (token) { post({ type: 'token', token: token }); },
      'error-callback': function (code) { post({ type: 'error', message: String(code || 'error') }); },
      'expired-callback': function () { post({ type: 'expired' }); },
      'timeout-callback': function () { post({ type: 'expired' }); }
    });
    post({ type: 'ready' });
  }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
</script>
</body>
</html>`;
}

type Pending = {
  resolve: (token: string) => void;
  reject: (error: Error) => void;
};

type CaptchaState = {
  /** Abre el captcha y resuelve con el token. */
  request: () => Promise<string>;
};

const CaptchaContext = createContext<CaptchaState | null>(null);

export function CaptchaProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const pending = useRef<Pending | null>(null);

  const finish = useCallback((error: Error | null, token?: string) => {
    const current = pending.current;
    pending.current = null;
    setVisible(false);
    setLoading(true);
    setError(null);
    if (!current) return;
    if (error) current.reject(error);
    else current.resolve(token ?? '');
  }, []);

  const request = useCallback(() => {
    if (!SITE_KEY) return Promise.resolve('');
    // Un doble toque no debe dejar la promesa anterior colgada para siempre.
    const previous = pending.current;
    pending.current = null;
    previous?.reject(new Error('Verificación reemplazada.'));
    return new Promise<string>((resolve, reject) => {
      pending.current = { resolve, reject };
      setError(null);
      setLoading(true);
      setAttempt((value) => value + 1);
      setVisible(true);
    });
  }, []);

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      let data: { type?: string; token?: string; message?: string };
      try {
        data = JSON.parse(event.nativeEvent.data) as typeof data;
      } catch {
        return;
      }
      if (data.type === 'token' && data.token) {
        finish(null, data.token);
      } else if (data.type === 'ready') {
        setLoading(false);
      } else if (data.type === 'expired') {
        setError('La verificación expiró. Intenta de nuevo.');
        setLoading(false);
      } else if (data.type === 'error') {
        setError('No pudimos completar la verificación. Intenta de nuevo.');
        setLoading(false);
      }
    },
    [finish],
  );

  const value = useMemo<CaptchaState>(() => ({ request }), [request]);

  return (
    <CaptchaContext.Provider value={value}>
      {children}
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => finish(new Error('Verificación cancelada.'))}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <Text style={styles.title}>Verificación de seguridad</Text>
            <Text style={styles.subtitle}>
              Confirma que eres una persona. Suele ser automático.
            </Text>

            <View style={styles.widget}>
              {visible ? (
                <WebView
                  key={attempt}
                  originWhitelist={['*']}
                  source={{ html: html(), baseUrl: `https://${HOST}` }}
                  javaScriptEnabled
                  domStorageEnabled
                  onMessage={handleMessage}
                  onError={() => {
                    setError('No pudimos cargar la verificación. Revisa tu conexión.');
                    setLoading(false);
                  }}
                  style={styles.webview}
                />
              ) : null}
              {loading && !error ? (
                <ActivityIndicator
                  style={styles.spinner}
                  size="small"
                  color={colors.primary}
                />
              ) : null}
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.actions}>
              {error ? (
                <Pressable
                  style={styles.button}
                  onPress={() => {
                    setError(null);
                    setLoading(true);
                    setAttempt((value) => value + 1);
                  }}>
                  <Text style={styles.buttonText}>Reintentar</Text>
                </Pressable>
              ) : null}
              <Pressable
                style={[styles.button, styles.ghost]}
                onPress={() => finish(new Error('Verificación cancelada.'))}>
                <Text style={[styles.buttonText, styles.ghostText]}>Cancelar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </CaptchaContext.Provider>
  );
}

export function useCaptcha(): CaptchaState {
  const context = useContext(CaptchaContext);
  if (!context) throw new Error('useCaptcha must be used inside CaptchaProvider');
  return context;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  widget: {
    minHeight: 90,
    marginTop: spacing.sm,
    borderRadius: radius.md,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  webview: { height: 90, backgroundColor: 'transparent' },
  spinner: { position: 'absolute', alignSelf: 'center' },
  error: { fontSize: 13, color: colors.red },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  button: {
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  buttonText: { color: '#fff', fontWeight: '600' },
  ghost: { backgroundColor: 'transparent' },
  ghostText: { color: colors.textMuted },
});
