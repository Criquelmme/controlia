import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import {
  activeOwnerId,
  getEntitlement,
  getShop,
  syncShop,
  uploadPhoto,
  type ShopResponse,
} from './api';
import { listUnsyncedPhotos, markPhotoSynced } from './local-shop';
import { setMoneyCurrency } from './format';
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
 * Sincroniza la moneda global de `money()` con la configurada en la tienda.
 * Comparte caché con el resto de pantallas (mismo `queryKey`).
 */
export function useCurrencySync(): void {
  const { session } = useAuth();
  const token = session?.access_token ?? '';
  const userId = session?.user.id;
  const { data } = useQuery({
    queryKey: ['shop', userId],
    queryFn: () => getShop(token),
    enabled: Boolean(token),
  });

  const currency = data?.shop?.settings?.currency ?? 'CLP';
  useEffect(() => {
    setMoneyCurrency(currency);
  }, [currency]);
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
  // Fuera del efecto: un refresh de sesión no debe reiniciar el throttle.
  const lastSyncAt = useRef(0);

  useEffect(() => {
    if (!token) return;
    let running = false;

    async function run() {
      if (running || Date.now() - lastSyncAt.current < 60_000) return;
      running = true;
      lastSyncAt.current = Date.now();
      try {
        if (!(await hasEntitlement(token))) return;
        const result = await syncShop(token);
        // El snapshot remoto es más viejo que cualquier mutación que ocurrió
        // mientras viajaba la petición: no pisar una versión local más nueva.
        queryClient.setQueryData<ShopResponse>(['shop', userId], (current) =>
          current && current.version > result.version
            ? current
            : { version: result.version, shop: result.shop },
        );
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
