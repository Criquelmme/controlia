import { Module } from '@nestjs/common';
import { ShopModule } from '../shop/shop.module';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';

@Module({
  imports: [ShopModule],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
