const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:3001/v1').replace(
  /\/+$/,
  '',
);

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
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

export function getShop(token: string): Promise<ShopResponse> {
  return request<ShopResponse>('/shop', token);
}

export function sendCommand(
  token: string,
  command: Command,
): Promise<ShopResponse> {
  return request<ShopResponse>('/shop/commands', token, {
    method: 'POST',
    body: JSON.stringify(command),
  });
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

export function assistantChat(
  token: string,
  key: string,
  provider: AssistantProvider,
  model: string,
  messages: AssistantMessage[],
): Promise<AssistantResponse> {
  return request<AssistantResponse>('/assistant/chat', token, {
    method: 'POST',
    headers: { 'X-LLM-Key': key },
    body: JSON.stringify({ provider, model, messages }),
  });
}

export function assistantTest(
  token: string,
  key: string,
  provider: AssistantProvider,
  model: string,
): Promise<{ ok: boolean; models: string[] }> {
  return request<{ ok: boolean; models: string[] }>('/assistant/test', token, {
    method: 'POST',
    headers: { 'X-LLM-Key': key },
    body: JSON.stringify({ provider, model }),
  });
}

export { API_URL };
