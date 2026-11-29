import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AssistantModule } from './assistant/assistant.module';
import { validateEnv } from './config/env';
import { HealthModule } from './health/health.module';
import { ShopModule } from './shop/shop.module';
import { SupabaseModule } from './supabase/supabase.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    SupabaseModule,
    ShopModule,
    UsersModule,
    AssistantModule,
    HealthModule,
  ],
})
export class AppModule {}
