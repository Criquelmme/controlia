import { Module } from '@nestjs/common';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { PhotosController } from './photos.controller';
import { PhotosService } from './photos.service';

@Module({
  imports: [EntitlementsModule],
  controllers: [PhotosController],
  providers: [PhotosService],
})
export class PhotosModule {}
