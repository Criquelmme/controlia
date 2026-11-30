import * as SecureStore from 'expo-secure-store';
import type { AssistantProvider } from './api';

export type AssistantConfig = {
  provider: AssistantProvider;
  model: string;
  key: string;
};

const STORAGE_KEY = 'controlia.assistant.config';

export const PROVIDER_LABELS: Record<AssistantProvider, string> = {
  openai: 'OpenAI',
  openrouter: 'OpenRouter',
  groq: 'Groq',
  deepseek: 'DeepSeek',
  mistral: 'Mistral',
  together: 'Together',
};

export const DEFAULT_MODELS: Record<AssistantProvider, string> = {
  openai: 'gpt-4.1-mini',
  openrouter: 'openai/gpt-4.1-mini',
  groq: 'llama-3.3-70b-versatile',
  deepseek: 'deepseek-flash',
  mistral: 'mistral-small-latest',
  together: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
};

export async function loadAssistantConfig(): Promise<AssistantConfig | null> {
  const raw = await SecureStore.getItemAsync(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AssistantConfig;
    if (!parsed.key || !parsed.provider || !parsed.model) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveAssistantConfig(config: AssistantConfig): Promise<void> {
  await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(config));
}

export async function clearAssistantConfig(): Promise<void> {
  await SecureStore.deleteItemAsync(STORAGE_KEY);
}
