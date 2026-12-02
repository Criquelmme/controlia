import {
  Body,
  Controller,
  HttpException,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EmailAvailabilityService } from './email-availability.service';
import { EmailCheckDto } from './dto/email-check.dto';

const WINDOW_MS = 60_000;
const MAX_CHECKS_PER_WINDOW = 20;
const MAX_TRACKED_IPS = 5_000;

/**
 * Endpoint público usado en el paso 1 del registro.
 *
 * No lleva guard porque se llama antes de tener sesión. Solo responde si el
 * correo existe (nunca datos del usuario) y limita las consultas por IP para
 * que no sirva para enumerar cuentas a gran escala.
 */
@ApiTags('Users')
@Controller('v1/users')
export class EmailAvailabilityController {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly emails: EmailAvailabilityService) {}

  @Post('email-check')
  @ApiOperation({ summary: 'Indica si un correo ya tiene una cuenta' })
  @ApiOkResponse({ schema: { example: { exists: false } } })
  async check(@Body() body: EmailCheckDto, @Req() request: { ip?: string }) {
    this.throttle(request.ip ?? 'unknown');
    return { exists: await this.emails.exists(body.email) };
  }

  private throttle(key: string): void {
    const now = Date.now();
    if (this.hits.size > MAX_TRACKED_IPS) {
      for (const [ip, entry] of this.hits) {
        if (entry.resetAt <= now) this.hits.delete(ip);
      }
    }

    const current = this.hits.get(key);
    if (!current || current.resetAt <= now) {
      this.hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
      return;
    }

    current.count += 1;
    if (current.count > MAX_CHECKS_PER_WINDOW) {
      throw new HttpException(
        'Demasiadas consultas. Espera un momento e intenta de nuevo.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
