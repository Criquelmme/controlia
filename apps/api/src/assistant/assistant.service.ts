import {
  BadRequestException,
  GatewayTimeoutException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ShopService } from '../shop/shop.service';
import { executeTool, toolDefinitions } from './assistant.tools';
import {
  PROVIDERS,
  type AssistantChatDto,
  type AssistantTestDto,
  type ProviderId,
} from './dto/assistant.dto';

type ToolCall = {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
};

type ApiMessage = {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content?: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
};

type ChatCompletionResponse = {
  choices?: {
    message?: {
      content?: string | null;
      tool_calls?: ToolCall[];
    };
  }[];
  usage?: unknown;
};

const SYSTEM_PROMPT = `Eres el asistente de Controlia, un sistema de gestión de tienda.
Respondes en español, con tono claro y breve.
Solo tienes acceso de LECTURA: nunca inventes que creaste, entregaste o cobraste algo.
Usa las herramientas para consultar datos reales antes de responder.
Si no hay datos o la pregunta es ambigua, dilo y pide precisión.
Los teléfonos y correos de clientes llegan enmascarados: no intentes reconstruirlos.
Los montos están en pesos chilenos (CLP). No des asesoría legal ni tributaria.`;

@Injectable()
export class AssistantService {
  constructor(private readonly shops: ShopService) {}

  private baseUrl(provider: ProviderId): string {
    const url = PROVIDERS[provider];
    if (!url) throw new BadRequestException('Proveedor no permitido.');
    return url;
  }

  private async request(
    provider: ProviderId,
    key: string,
    path: string,
    init: RequestInit,
    timeoutMs: number,
  ): Promise<Response> {
    try {
      return await fetch(`${this.baseUrl(provider)}${path}`, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new GatewayTimeoutException('El proveedor del modelo no respondió a tiempo.');
    }
  }

  private providerError(status: number, provider: ProviderId): never {
    if (status === 401 || status === 403) {
      throw new BadRequestException('La API key del proveedor no es válida.');
    }
    if (status === 429) {
      throw new HttpException(
        'El proveedor alcanzó su límite de uso. Intenta más tarde.',
        429,
      );
    }
    if (status === 404) {
      throw new BadRequestException(
        `El modelo o proveedor ${provider} no está disponible.`,
      );
    }
    throw new ServiceUnavailableException('El proveedor del modelo falló. Intenta nuevamente.');
  }

  async chat(owner: string, key: string, body: AssistantChatDto) {
    const shop = (await this.shops.read(owner)).shop;
    const messages: ApiMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...body.messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
    ];
    const toolsUsed: string[] = [];

    for (let step = 0; step < 6; step += 1) {
      const response = await this.request(
        body.provider,
        key,
        '/chat/completions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: body.model,
            messages,
            tools: toolDefinitions,
            tool_choice: 'auto',
            temperature: 0.2,
            max_tokens: 900,
          }),
        },
        45_000,
      );

      if (!response.ok) this.providerError(response.status, body.provider);

      let data: ChatCompletionResponse;
      try {
        data = (await response.json()) as ChatCompletionResponse;
      } catch {
        throw new ServiceUnavailableException('El proveedor devolvió una respuesta inválida.');
      }

      const message = data.choices?.[0]?.message;
      if (!message) {
        throw new ServiceUnavailableException('El proveedor no devolvió una respuesta.');
      }

      if (message.tool_calls?.length) {
        messages.push({
          role: 'assistant',
          content: message.content ?? null,
          tool_calls: message.tool_calls,
        });
        for (const call of message.tool_calls) {
          let args: Record<string, unknown> = {};
          try {
            const parsed = JSON.parse(call.function.arguments || '{}') as unknown;
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              args = parsed as Record<string, unknown>;
            }
          } catch {
            args = {};
          }
          toolsUsed.push(call.function.name);
          const result = executeTool(shop, call.function.name, args);
          messages.push({
            role: 'tool',
            tool_call_id: call.id,
            content: JSON.stringify(result),
          });
        }
        continue;
      }

      return {
        answer: message.content ?? '',
        toolsUsed: [...new Set(toolsUsed)],
        usage: data.usage ?? null,
      };
    }

    throw new GatewayTimeoutException(
      'El asistente necesitó demasiados pasos. Intenta una pregunta más concreta.',
    );
  }

  async test(key: string, body: AssistantTestDto) {
    const response = await this.request(
      body.provider,
      key,
      '/models',
      { headers: { Authorization: `Bearer ${key}` } },
      15_000,
    );

    if (response.ok) {
      const data = (await response.json()) as { data?: { id?: string }[] };
      return {
        ok: true,
        provider: body.provider,
        models: (data.data ?? [])
          .map((model) => model.id)
          .filter(Boolean)
          .slice(0, 30),
      };
    }

    if (response.status === 404) {
      const probe = await this.request(
        body.provider,
        key,
        '/chat/completions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: body.model,
            messages: [{ role: 'user', content: 'ping' }],
            max_tokens: 1,
          }),
        },
        20_000,
      );
      if (probe.ok) return { ok: true, provider: body.provider, models: [] };
      this.providerError(probe.status, body.provider);
    }

    this.providerError(response.status, body.provider);
  }
}
