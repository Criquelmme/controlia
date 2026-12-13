import { ConflictException, Injectable } from '@nestjs/common';
import {
  applyCommand,
  BusinessError,
  type Command,
  type Shop,
} from '@controlia/domain';
import { ShopStoreService } from './shop-store.service';

@Injectable()
export class ShopService {
  constructor(private readonly store: ShopStoreService) {}

  read(owner: string): Promise<{ version: number; shop: Shop }> {
    return this.store.readShop(owner);
  }

  /** Deja la tienda del usuario en cero en el servidor. */
  async reset(owner: string): Promise<{ ok: true }> {
    await this.store.resetShop(owner);
    return { ok: true };
  }

  async apply(owner: string, command: Command): Promise<{ version: number; shop: Shop }> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await this.store.readShop(owner);
      const next = applyCommand(current.shop, command);
      if (next === current.shop) return current;
      if (await this.store.writeShop(owner, current.version, next)) {
        return { shop: next, version: current.version + 1 };
      }
    }
    throw new ConflictException(
      'La tienda cambió desde otro dispositivo. Actualiza e intenta nuevamente.',
    );
  }

  /**
   * Sincronización: aplica en el servidor los comandos pendientes del
   * dispositivo (idempotentes por `id`) y devuelve el documento autoritativo.
   * Los proveedores se excluyen porque tienen su propio flujo en la nube.
   */
  async sync(
    owner: string,
    commands: Command[],
  ): Promise<{
    version: number;
    shop: Shop;
    applied: string[];
    failed: { id: string; error: string }[];
  }> {
    const usable = commands.filter(
      (command) => !command.kind.startsWith('supplier.'),
    );

    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await this.store.readShop(owner);
      let shop = current.shop;
      const applied: string[] = [];
      const failed: { id: string; error: string }[] = [];

      for (const command of usable) {
        try {
          const next = applyCommand(shop, command);
          if (next !== shop) shop = next;
          applied.push(command.id);
        } catch (error) {
          if (error instanceof BusinessError) {
            failed.push({ id: command.id, error: error.message });
            continue;
          }
          throw error;
        }
      }

      if (shop === current.shop) {
        return { version: current.version, shop, applied, failed };
      }
      if (await this.store.writeShop(owner, current.version, shop)) {
        return { version: current.version + 1, shop, applied, failed };
      }
    }

    throw new ConflictException(
      'La tienda cambió desde otro dispositivo. Actualiza e intenta nuevamente.',
    );
  }
}
