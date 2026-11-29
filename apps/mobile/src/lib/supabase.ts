import 'react-native-url-polyfill/auto';
import 'react-native-get-random-values';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabaseConfigured = Boolean(url && key);

const CHUNK_SIZE = 1800;

/**
 * SecureStore has a value size limit on some platforms, and the Supabase
 * session JSON easily exceeds it. Chunk the value and keep the chunk count in
 * a separate key.
 */
const chunkedStorage = {
  async getItem(storageKey: string): Promise<string | null> {
    const countRaw = await SecureStore.getItemAsync(`${storageKey}__chunks`);
    if (!countRaw) return SecureStore.getItemAsync(storageKey);
    const count = Number(countRaw);
    if (!Number.isInteger(count) || count <= 0) return null;
    const parts = await Promise.all(
      Array.from({ length: count }, (_, index) =>
        SecureStore.getItemAsync(`${storageKey}__${index}`),
      ),
    );
    if (parts.some((part) => part === null)) return null;
    return parts.join('');
  },

  async setItem(storageKey: string, value: string): Promise<void> {
    const previousRaw = await SecureStore.getItemAsync(`${storageKey}__chunks`);
    const previous = Number(previousRaw ?? 0);
    const chunks: string[] = [];
    for (let index = 0; index < value.length; index += CHUNK_SIZE) {
      chunks.push(value.slice(index, index + CHUNK_SIZE));
    }
    await Promise.all(
      chunks.map((chunk, index) =>
        SecureStore.setItemAsync(`${storageKey}__${index}`, chunk),
      ),
    );
    await SecureStore.setItemAsync(`${storageKey}__chunks`, String(chunks.length));
    for (let index = chunks.length; index < previous; index += 1) {
      await SecureStore.deleteItemAsync(`${storageKey}__${index}`);
    }
    await SecureStore.deleteItemAsync(storageKey);
  },

  async removeItem(storageKey: string): Promise<void> {
    const countRaw = await SecureStore.getItemAsync(`${storageKey}__chunks`);
    const count = Number(countRaw ?? 0);
    await Promise.all(
      Array.from({ length: count }, (_, index) =>
        SecureStore.deleteItemAsync(`${storageKey}__${index}`),
      ),
    );
    await SecureStore.deleteItemAsync(`${storageKey}__chunks`);
    await SecureStore.deleteItemAsync(storageKey);
  },
};

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url, key, {
      auth: {
        storage: chunkedStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
