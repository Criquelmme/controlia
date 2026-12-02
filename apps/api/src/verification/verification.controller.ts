import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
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
import {
  CheckVerificationDto,
  StartVerificationDto,
} from './dto/verification.dto';
import { VerificationService } from './verification.service';

@ApiTags('Verification')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Falta el token o la sesión expiró.' })
@UseGuards(SupabaseAuthGuard)
@Controller('v1/verification')
export class VerificationController {
  constructor(private readonly verification: VerificationService) {}

  @Post('start')
  @ApiOperation({
    summary: 'Enviar un código de verificación por correo o WhatsApp',
  })
  @ApiOkResponse({
    schema: {
      example: {
        sent: true,
        channel: 'email',
        destination: 'persona@correo.cl',
        expiresInSeconds: 600,
      },
    },
  })
  start(
    @CurrentUser() user: SessionUser,
    @Body() body: StartVerificationDto,
    @Req() request: { ip?: string },
  ) {
    return this.verification.start(
      user.userId,
      body.channel,
      body?.captchaToken,
      request.ip,
    );
  }

  @Post('check')
  @ApiOperation({ summary: 'Validar el código de verificación' })
  @ApiOkResponse({
    schema: { example: { verified: true, channel: 'email', destination: 'persona@correo.cl' } },
  })
  check(@CurrentUser() user: SessionUser, @Body() body: CheckVerificationDto) {
    return this.verification.check(user.userId, body.channel, body.code);
  }

  @Get('status')
  @ApiOperation({ summary: 'Estado de verificación del teléfono registrado' })
  status(@CurrentUser() user: SessionUser, @Query('phone') phone?: string) {
    return this.verification.status(user.userId, phone);
  }

  @Get('phone')
  @ApiOperation({ summary: 'Teléfono guardado del usuario' })
  phone(@CurrentUser() user: SessionUser) {
    return this.verification.phone(user.userId);
  }
}
