import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { BusinessError } from '@controlia/domain';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/session-user';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { CommandDto, SyncDto } from './dto/command.dto';
import { ShopService } from './shop.service';

@ApiTags('Shop')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Falta el token o la sesión expiró.' })
@UseGuards(SupabaseAuthGuard)
@Controller('v1/shop')
export class ShopController {
  constructor(private readonly shop: ShopService) {}

  @Get()
  @ApiOperation({ summary: 'Obtener la tienda del usuario autenticado' })
  @ApiOkResponse({
    description: 'Documento completo de la tienda y su versión.',
    schema: {
      example: {
        version: 4,
        shop: {
          clients: [],
          variants: [],
          orders: [],
          supplies: [],
          movements: [],
          operations: [],
        },
      },
    },
  })
  get(@CurrentUser() user: SessionUser) {
    return this.shop.read(user.shopOwnerId);
  }

  @Post('commands')
  @ApiOperation({
    summary: 'Ejecutar un comando de negocio con idempotencia y control de versión',
  })
  @ApiBody({
    type: CommandDto,
    examples: {
      createClient: {
        summary: 'Crear cliente',
        value: {
          id: '6f9619ff-8b86-4d01-b42d-00cf4fc964ff',
          kind: 'client.save',
          payload: { name: 'Camila González', phone: '+56 9 1234 5678', notes: '' },
        },
      },
      createOrder: {
        summary: 'Crear pedido',
        value: {
          id: '0f8fad5b-d9cb-469f-a165-70867728950e',
          kind: 'order.create',
          payload: {
            clientId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
            lines: [
              { variantId: 'f47ac10b-58cc-4372-a567-0e02b2c3d480', quantity: 1 },
            ],
            paymentMode: 'now',
            method: 'cash',
          },
        },
      },
      adjustStock: {
        summary: 'Ajustar stock',
        value: {
          id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
          kind: 'stock.adjust',
          payload: {
            variantId: 'f47ac10b-58cc-4372-a567-0e02b2c3d480',
            delta: 5,
            reason: 'Reposición de mercadería',
          },
        },
      },
    },
  })
  async command(@CurrentUser() user: SessionUser, @Body() command: CommandDto) {
    try {
      return await this.shop.apply(user.shopOwnerId, command);
    } catch (error) {
      if (error instanceof BusinessError) throw new BadRequestException(error.message);
      throw error;
    }
  }

  @Post('sync')
  @ApiOperation({
    summary: 'Aplicar comandos pendientes del dispositivo y devolver la tienda autoritativa',
  })
  async sync(@CurrentUser() user: SessionUser, @Body() body: SyncDto) {
    try {
      return await this.shop.sync(user.shopOwnerId, body.commands);
    } catch (error) {
      if (error instanceof BusinessError) throw new BadRequestException(error.message);
      throw error;
    }
  }

  @Post('reset')
  @ApiOperation({
    summary: 'Borrar la tienda del servidor (tienda en cero)',
    description:
      'Elimina el documento de la tienda y las fotos sincronizadas del usuario. ' +
      'Es irreversible; la app lo usa desde "Reiniciar app" con doble confirmación.',
  })
  @ApiOkResponse({ description: 'Tienda borrada.', schema: { example: { ok: true } } })
  reset(@CurrentUser() user: SessionUser) {
    return this.shop.reset(user.shopOwnerId);
  }
}
