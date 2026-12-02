import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AssistantModule } from './assistant/assistant.module';
import { validateEnv } from './config/env';
import { EntitlementsModule } from './entitlements/entitlements.module';
import { HealthModule } from './health/health.module';
import { PhotosModule } from './photos/photos.module';
import { ShopModule } from './shop/shop.module';
import { SupabaseModule } from './supabase/supabase.module';
import { UsersModule } from './users/users.module';
import { VerificationModule } from './verification/verification.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    SupabaseModule,
    ShopModule,
    UsersModule,
    AssistantModule,
    EntitlementsModule,
    PhotosModule,
    VerificationModule,
    HealthModule,
  ],
})
export class AppModule {}
