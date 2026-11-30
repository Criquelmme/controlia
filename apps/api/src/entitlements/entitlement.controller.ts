import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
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
import { RedeemLicenseDto } from './dto/entitlement.dto';
import { EntitlementService } from './entitlement.service';

@ApiTags('Entitlement')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Falta el token o la sesión expiró.' })
@UseGuards(SupabaseAuthGuard)
@Controller('v1/entitlement')
export class EntitlementController {
  constructor(private readonly entitlements: EntitlementService) {}

  @Get()
  @ApiOperation({ summary: 'Estado de la licencia de funciones pagadas' })
  @ApiOkResponse({
    schema: {
      example: {
        active: true,
        plan: 'sync',
        source: 'manual',
        expiresAt: null,
      },
    },
  })
  get(@CurrentUser() user: SessionUser) {
    return this.entitlements.get(user.shopOwnerId);
  }

  @Post('redeem')
  @ApiOperation({ summary: 'Canjear un código de licencia (pruebas)' })
  redeem(@CurrentUser() user: SessionUser, @Body() body: RedeemLicenseDto) {
    return this.entitlements.redeem(user.shopOwnerId, body.code);
  }
}
