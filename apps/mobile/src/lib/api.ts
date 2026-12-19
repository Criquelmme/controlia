import { applyCommand, emptyShop, type Shop } from '@controlia/domain';
import {
  ackCommands,
  applyLocalCommand,
  isSeeded,
  mergeCloudSuppliers,
  pendingCommands,
  readLocalShop,
  replaceFromServer,
  seedLocalShop,
} from './local-shop';
import { supabase } from './supabase';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:3001/v1').replace(
  /\/+$/,
  '',
);

let activeOwner: string | null = null;

/**
 * El propietario de la tienda: `app_metadata.shop_owner` para colaboradores o
 * el id del usuario para el dueño. Lo fija AuthProvider en cada render.
 */
export function setActiveOwner(owner: string | null): void {
  activeOwner = owner;
}

/** El propietario de la tienda (shop_owner para colaboradores, o el usuario). */
export function activeOwnerId(): string | null {
  return activeOwner;
}

function currentOwner(): string {
  if (!activeOwner) throw new ApiError('Inicia sesión para continuar.', 401);
  return activeOwner;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Renueva la sesión de Supabase y devuelve el nuevo access token.
 * `fatal` indica que el refresh token ya no sirve (la sesión debe reiniciarse);
 * los fallos de red no son fatales.
 */
async function refreshAccessToken(): Promise<{ token: string | null; fatal: boolean }> {
  const client = supabase;
  if (!client) return { token: null, fatal: false };
  try {
    const { data, error } = await client.auth.refreshSession();
    if (!error) return { token: data.session?.access_token ?? null, fatal: false };
    const detail = [
      (error as { code?: string }).code,
      (error as { name?: string }).name,
      error.message,
    ]
      .filter(Boolean)
      .join(' ');
    const fatal = /refresh.?token|session.?missing|invalid/i.test(detail);
    return { token: null, fatal };
  } catch {
    return { token: null, fatal: false };
  }
}

async function request<T>(
  path: string,
  token: string,
  init: RequestInit = {},
  timeoutMs = 20_000,
): Promise<T> {
  return requestOnce<T>(path, token, init, timeoutMs, true);
}

async function requestOnce<T>(
  path: string,
  token: string,
  init: RequestInit,
  timeoutMs: number,
  allowRefresh: boolean,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        // Solo JSON cuando hay body: un POST sin body (p. ej. /shop/reset)
        // no debe llevar Content-Type, o Fastify responde 400.
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });
    const text = await response.text();
    const body = text ? (JSON.parse(text) as unknown) : null;
    if (!response.ok) {
      // El access token pudo caducar mientras la app estaba abierta o en
      // segundo plano: renovamos una sola vez y reintentamos.
      if (response.status === 401 && allowRefresh) {
        const refreshed = await refreshAccessToken();
        if (refreshed.token && refreshed.token !== token) {
          return requestOnce<T>(path, refreshed.token, init, timeoutMs, false);
        }
        // El refresh token ya no es válido: cerramos la sesión local para que
        // la app vuelva al login en lugar de mostrar "sin licencia".
        if (refreshed.fatal && supabase) {
          void supabase.auth.signOut({ scope: 'local' });
        }
      }
      const message =
        body && typeof body === 'object' && 'error' in body
          ? String((body as { error: unknown }).error)
          : `Error ${response.status}`;
      throw new ApiError(message, response.status);
    }
    return body as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('La API tardó demasiado en responder.', 0);
    }
    throw new ApiError(
      'No se pudo conectar con la API. Revisa tu conexión.',
      0,
    );
  } finally {
    clearTimeout(timeout);
  }
}

export type Command = {
  id: string;
  kind: string;
  payload: Record<string, unknown>;
};

export type ShopResponse = {
  version: number;
  shop: import('@controlia/domain').Shop;
};

/**
 * Lee la tienda local. La primera vez importa el documento remoto (si hay
 * conexión) para no perder datos existentes; si no, arranca vacía y reintenta
 * en la siguiente lectura.
 */
export async function getShop(token: string): Promise<ShopResponse> {
  const owner = currentOwner();
  const local = readLocalShop(owner);
  if (local && (isSeeded(owner) || local.version > 0)) return local;

  let remote: ShopResponse | null = null;
  try {
    remote = await request<ShopResponse>('/shop', token, {}, 8_000);
  } catch {
    remote = null;
  }

  if (remote) return seedLocalShop(owner, remote.shop, remote.version);
  if (local) return local;
  return seedLocalShop(owner, emptyShop(), 0, false);
}

/**
 * Aplica el comando en el dispositivo. Los proveedores son la excepción: se
 * guardan siempre en la nube y luego se actualiza su espejo local.
 */
export async function sendCommand(
  token: string,
  command: Command,
): Promise<ShopResponse> {
  const owner = currentOwner();

  if (command.kind.startsWith('supplier.')) {
    const cloud = await request<ShopResponse>('/shop/commands', token, {
      method: 'POST',
      body: JSON.stringify(command),
    });
    return mergeCloudSuppliers(owner, cloud.shop.suppliers);
  }

  return applyLocalCommand(owner, command);
}

export type SyncResult = ShopResponse & {
  failed: { id: string; error: string }[];
};

/**
 * Borra la tienda del servidor (documento + fotos sincronizadas).
 * Irreversible: la app solo lo llama desde "Reiniciar app".
 */
export async function resetShop(token: string): Promise<{ ok: true }> {
  return request<{ ok: true }>('/shop/reset', token, { method: 'POST' }, 30_000);
}

/**
 * Sincronización con el servidor: sube los comandos pendientes, adopta el
 * documento autoritativo y reaplica los comandos creados durante el viaje.
 */
export async function syncShop(token: string): Promise<SyncResult> {
  const owner = currentOwner();
  const pending = pendingCommands(owner);

  const remote = await request<ShopResponse & {
    applied: string[];
    failed: { id: string; error: string }[];
  }>(
    '/shop/sync',
    token,
    { method: 'POST', body: JSON.stringify({ commands: pending }) },
    45_000,
  );

  const failedList = remote.failed ?? [];
  const failedIds = new Set(failedList.map((item) => item.id));
  const sent = new Set(pending.map((command) => command.id));
  const extra = pendingCommands(owner).filter((command) => !sent.has(command.id));
  // Un comando rechazado por una regla de negocio nunca va a funcionar (p. ej.
  // referencia a un producto que ya no existe). Se descarta de la cola para no
  // bloquear las próximas sincronizaciones; si todavía puede aplicarse
  // localmente, se conserva su efecto en este teléfono.
  const rejected: Command[] = [];
  for (const command of pending) {
    if (!failedIds.has(command.id)) continue;
    try {
      applyCommand(remote.shop, command);
      rejected.push(command);
    } catch {
      // No se puede reaplicar: se descarta y se informa una sola vez.
    }
  }
  const local = replaceFromServer(owner, remote.version, remote.shop, [
    ...extra,
    ...rejected,
  ]);
  ackCommands(owner, [...sent]);

  return { ...local, failed: failedList };
}

export type Entitlement = {
  active: boolean;
  plan: string | null;
  source: string | null;
  expiresAt: string | null;
};

export function getEntitlement(token: string): Promise<Entitlement> {
  return request<Entitlement>('/entitlement', token, {}, 12_000);
}

export type PhotoKind = 'product' | 'supplier';

export type UploadPhotoInput = {
  id: string;
  kind: PhotoKind;
  entityId?: string | null;
  base64: string;
  mime?: string;
  localUri?: string | null;
  createdAt?: string;
};

export type StoredPhoto = {
  id: string;
  kind: PhotoKind;
  entityId: string | null;
  mime: string;
  createdAt: string;
};

/**
 * Sincroniza una foto (base64) al servidor. SOLO funciona con licencia activa;
 * la API responde 403 si no la hay.
 */
export function uploadPhoto(token: string, photo: UploadPhotoInput): Promise<StoredPhoto> {
  return request<StoredPhoto>(
    '/photos',
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        id: photo.id,
        kind: photo.kind,
        entityId: photo.entityId ?? null,
        base64: photo.base64,
        mime: photo.mime ?? 'image/jpeg',
        localUri: photo.localUri ?? null,
        createdAt: photo.createdAt,
      }),
    },
    45_000,
  );
}

export function redeemLicense(token: string, code: string): Promise<Entitlement> {
  return request<Entitlement>(
    '/entitlement/redeem',
    token,
    { method: 'POST', body: JSON.stringify({ code }) },
    15_000,
  );
}

export type VerificationChannel = 'email' | 'whatsapp';

export function startVerification(
  token: string,
  channel: VerificationChannel,
  captchaToken?: string,
): Promise<{
  sent: boolean;
  channel: string;
  destination: string;
  expiresInSeconds: number;
}> {
  return request(
    '/verification/start',
    token,
    { method: 'POST', body: JSON.stringify({ channel, captchaToken }) },
    25_000,
  );
}

export function checkVerification(
  token: string,
  channel: VerificationChannel,
  code: string,
): Promise<{ verified: boolean; channel: string; destination: string }> {
  return request(
    '/verification/check',
    token,
    { method: 'POST', body: JSON.stringify({ channel, code }) },
    20_000,
  );
}

export function getVerificationPhone(
  token: string,
): Promise<{ phone: string | null }> {
  return request('/verification/phone', token, {}, 12_000);
}

/**
 * Comprueba si el correo ya tiene cuenta. Se usa en el paso 1 del registro,
 * antes de tener sesión, así que no envía token.
 */
export async function checkEmailRegistered(email: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`${API_URL}/users/email-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
      signal: controller.signal,
    });
    const text = await response.text();
    const body = text ? (JSON.parse(text) as unknown) : null;
    if (!response.ok) {
      const message =
        body && typeof body === 'object' && 'error' in body
          ? String((body as { error: unknown }).error)
          : `Error ${response.status}`;
      throw new ApiError(message, response.status);
    }
    return Boolean((body as { exists?: boolean } | null)?.exists);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('La API tardó demasiado en responder.', 0);
    }
    throw new ApiError('No se pudo conectar con la API. Revisa tu conexión.', 0);
  } finally {
    clearTimeout(timeout);
  }
}

export function createUser(
  token: string,
  email: string,
  password: string,
): Promise<{ user: { id: string; email: string } }> {
  return request('/users', token, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export type AssistantProvider =
  | 'openai'
  | 'openrouter'
  | 'groq'
  | 'deepseek'
  | 'mistral'
  | 'together';

export type AssistantMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type AssistantResponse = {
  answer: string;
  toolsUsed: string[];
  usage: unknown;
};

// La API encadena hasta 6 llamadas al proveedor con un presupuesto total de
// 120 s; el cliente espera un poco más para recibir el error real del servidor.
const ASSISTANT_CHAT_TIMEOUT_MS = 135_000;
// La API prueba /models (15 s) y, si responde 404, /chat/completions (20 s).
const ASSISTANT_TEST_TIMEOUT_MS = 45_000;

export function assistantChat(
  token: string,
  key: string,
  provider: AssistantProvider,
  model: string,
  messages: AssistantMessage[],
): Promise<AssistantResponse> {
  return request<AssistantResponse>(
    '/assistant/chat',
    token,
    {
      method: 'POST',
      headers: { 'X-LLM-Key': key },
      body: JSON.stringify({ provider, model, messages }),
    },
    ASSISTANT_CHAT_TIMEOUT_MS,
  );
}

export type ScanKind = 'supplier' | 'product';

export type ScanResult = {
  kind: ScanKind;
  summary: string;
  confidence: 'high' | 'medium' | 'low';
  visibleText: string;
  fields: Record<string, unknown>;
  usage: unknown;
};

export function assistantScan(
  token: string,
  key: string,
  provider: AssistantProvider,
  model: string,
  kind: ScanKind,
  image: string,
): Promise<ScanResult> {
  return request<ScanResult>(
    '/assistant/scan',
    token,
    {
      method: 'POST',
      headers: { 'X-LLM-Key': key },
      body: JSON.stringify({ provider, model, kind, image }),
    },
    90_000,
  );
}

export type PostReviewResult = {
  summary: string;
  textSuggestion: string;
  improvements: string[];
  hashtags: string[];
  imageFeedback: string;
  recommendedDate: string | null;
  orderAdvice: string;
  warnings: string[];
  confidence: 'high' | 'medium' | 'low';
  usage: unknown;
};

/**
 * Analiza una publicación (texto, fecha e imagen opcional) y devuelve
 * recomendaciones. No guarda nada en el servidor.
 */
export function assistantPostReview(
  token: string,
  key: string,
  provider: AssistantProvider,
  model: string,
  input: { text: string; date: string; image?: string },
): Promise<PostReviewResult> {
  return request<PostReviewResult>(
    '/assistant/post-review',
    token,
    {
      method: 'POST',
      headers: { 'X-LLM-Key': key },
      body: JSON.stringify({ provider, model, ...input }),
    },
    90_000,
  );
}

export function assistantTest(
  token: string,
  key: string,
  provider: AssistantProvider,
  model: string,
): Promise<{ ok: boolean; models: string[] }> {
  return request<{ ok: boolean; models: string[] }>(
    '/assistant/test',
    token,
    {
      method: 'POST',
      headers: { 'X-LLM-Key': key },
      body: JSON.stringify({ provider, model }),
    },
    ASSISTANT_TEST_TIMEOUT_MS,
  );
}

export { API_URL };
