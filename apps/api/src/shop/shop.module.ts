import { Module } from '@nestjs/common';
import { ShopController } from './shop.controller';
import { ShopService } from './shop.service';
import { ShopStoreService } from './shop-store.service';

@Module({
  controllers: [ShopController],
  providers: [ShopStoreService, ShopService],
  exports: [ShopService],
})
export class ShopModule {}
