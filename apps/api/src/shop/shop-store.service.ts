import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { emptyShop, normalizeShop, type Shop } from '@controlia/domain';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class ShopStoreService {
  constructor(private readonly supabase: SupabaseService) {}

  async readShop(owner: string): Promise<{ version: number; shop: Shop }> {
    const { data, error } = await this.supabase.adminClient
      .from('shops')
      .select('version,data')
      .eq('owner', owner)
      .maybeSingle();

    if (error) {
      throw new ServiceUnavailableException('No se pudo cargar la tienda. Intenta nuevamente.');
    }
    if (!data) return { version: 0, shop: emptyShop() };
    return { version: data.version as number, shop: normalizeShop(data.data as Shop) };
  }

  /**
   * Borra la tienda del usuario en el servidor y las fotos sincronizadas.
   * Se usa al reiniciar la app desde el dispositivo: deja todo en cero.
   */
  async resetShop(owner: string): Promise<void> {
    const shop = await this.supabase.adminClient.from('shops').delete().eq('owner', owner);
    if (shop.error) {
      throw new ServiceUnavailableException(
        'No se pudo borrar la tienda del servidor. Intenta nuevamente.',
      );
    }
    const photos = await this.supabase.adminClient
      .from('photos')
      .delete()
      .eq('owner', owner);
    if (photos.error) {
      throw new ServiceUnavailableException(
        'No se pudieron borrar las fotos del servidor. Intenta nuevamente.',
      );
    }
  }

  async writeShop(owner: string, version: number, next: Shop): Promise<boolean> {
    if (version === 0) {
      const { error } = await this.supabase.adminClient
        .from('shops')
        .insert({ owner, version: 1, data: next });
      if (error?.code === '23505') return false;
      if (error) {
        throw new ServiceUnavailableException('No se pudo guardar la tienda. Intenta nuevamente.');
      }
      return true;
    }

    const { data, error } = await this.supabase.adminClient
      .from('shops')
      .update({ version: version + 1, data: next })
      .eq('owner', owner)
      .eq('version', version)
      .select('version')
      .maybeSingle();

    if (error) {
      throw new ServiceUnavailableException('No se pudo guardar la tienda. Intenta nuevamente.');
    }
    return data !== null;
  }
}
