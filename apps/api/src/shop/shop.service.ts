import { ConflictException, Injectable } from '@nestjs/common';
import { applyCommand, type Command, type Shop } from '@controlia/domain';
import { ShopStoreService } from './shop-store.service';

@Injectable()
export class ShopService {
  constructor(private readonly store: ShopStoreService) {}

  read(owner: string): Promise<{ version: number; shop: Shop }> {
    return this.store.readShop(owner);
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
}
