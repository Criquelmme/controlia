import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Post,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/session-user';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateUserDto } from './dto/create-user.dto';

@ApiTags('Users')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('v1/users')
export class UsersController {
  constructor(private readonly supabase: SupabaseService) {}

  @Post()
  @ApiOperation({ summary: 'Crear un acceso colaborador para la misma tienda' })
  @ApiCreatedResponse({
    schema: {
      example: {
        user: { id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479', email: 'persona@correo.cl' },
      },
    },
  })
  async create(@CurrentUser() user: SessionUser, @Body() body: CreateUserDto) {
    if (user.userId !== user.shopOwnerId) {
      throw new ForbiddenException('Solo la administradora puede crear usuarios.');
    }

    const { data, error } = await this.supabase.adminClient.auth.admin.createUser({
      email: body.email.trim(),
      password: body.password,
      email_confirm: true,
      app_metadata: { shop_owner: user.shopOwnerId },
    });

    if (error) {
      if (error.code === 'email_exists' || error.status === 422) {
        throw new ConflictException('Ya existe una cuenta con ese correo.');
      }
      throw new ServiceUnavailableException('No se pudo crear el usuario. Intenta nuevamente.');
    }

    return { user: { id: data.user.id, email: data.user.email } };
  }
}
