import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('v1/health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Comprobar que la API está en línea' })
  check() {
    return { status: 'ok', service: 'controlia-api', timestamp: new Date().toISOString() };
  }
}
