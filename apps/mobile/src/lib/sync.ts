import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { activeOwnerId, getEntitlement, syncShop, uploadPhoto } from './api';
import { listUnsyncedPhotos, markPhotoSynced } from './local-shop';
import { useAuth } from './auth';

let cache: { token: string; at: number; active: boolean } | null = null;

/** Consulta (con caché corta) si el usuario tiene licencia activa. */
export async function hasEntitlement(token: string): Promise<boolean> {
  if (cache && cache.token === token && Date.now() - cache.at < 60_000) {
    return cache.active;
  }
  try {
    const entitlement = await getEntitlement(token);
    cache = { token, at: Date.now(), active: entitlement.active };
    return entitlement.active;
  } catch {
    return false;
  }
}

export function invalidateEntitlement(): void {
  cache = null;
}

/**
 * Sincroniza fotos locales al servidor. SOLO con licencia activa.
 * Sube las fotos no sincronizadas (con base64) vía `POST /v1/photos` y las
 * marca como sincronizadas. Sin licencia no hace nada (las fotos siguen
 * guardadas localmente). Devuelve cuántas se subieron.
 */
export async function syncPhotos(token: string, owner: string): Promise<number> {
  if (!(await hasEntitlement(token))) return 0;
  let uploaded = 0;
  for (const photo of listUnsyncedPhotos(owner)) {
    if (!photo.base64) continue;
    try {
      await uploadPhoto(token, {
        id: photo.id,
        kind: photo.kind,
        entityId: photo.entityId,
        base64: photo.base64,
        mime: photo.mime,
        localUri: photo.localUri,
        createdAt: photo.createdAt,
      });
      markPhotoSynced(photo.id);
      uploaded++;
    } catch {
      // Sin conexión o error: se reintenta en la próxima sincronización.
    }
  }
  return uploaded;
}

/**
 * Sincronización automática: al abrir la app y al volver a primer plano, si la
 * licencia está activa. El servidor es autoritativo y los comandos pendientes
 * se reaplican.
 */
export function useAutoSync(): void {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const token = session?.access_token ?? '';
  const userId = session?.user.id;

  useEffect(() => {
    if (!token) return;
    let last = 0;
    let running = false;

    async function run() {
      if (running || Date.now() - last < 60_000) return;
      running = true;
      last = Date.now();
      try {
        if (!(await hasEntitlement(token))) return;
        const result = await syncShop(token);
        queryClient.setQueryData(['shop', userId], {
          version: result.version,
          shop: result.shop,
        });
        // Fotos de productos/proveedores: sincronizar solo con licencia activa.
        await syncPhotos(token, activeOwnerId() ?? userId ?? '');
      } catch {
        // Sin conexión o servidor caído: se reintenta al volver a primer plano.
      } finally {
        running = false;
      }
    }

    void run();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run();
    });
    return () => subscription.remove();
  }, [token, userId, queryClient]);
}
