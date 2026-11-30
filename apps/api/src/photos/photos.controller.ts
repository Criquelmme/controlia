import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/session-user';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { UploadPhotoDto } from './photos.dto';
import { PhotosService } from './photos.service';

@ApiTags('Photos')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Falta el token o la sesión expiró.' })
@UseGuards(SupabaseAuthGuard)
@Controller('v1/photos')
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post()
  @ApiOperation({
    summary:
      'Sincronizar una foto (base64) al servidor. Solo con licencia activa.',
  })
  @ApiOkResponse({ description: 'Foto almacenada en el servidor.' })
  upload(@CurrentUser() user: SessionUser, @Body() body: UploadPhotoDto) {
    return this.photos.upload(user.shopOwnerId, body);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar fotos sincronizadas. Solo con licencia activa.',
  })
  list(
    @CurrentUser() user: SessionUser,
    @Query('kind') kind?: 'product' | 'supplier',
  ) {
    return this.photos.list(user.shopOwnerId, kind);
  }
}
