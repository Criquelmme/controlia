import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsObject,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';

export class CommandDto {
  @ApiProperty({
    description: 'Identificador idempotente generado por el cliente (UUID).',
    example: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  })
  @IsString()
  @Length(1, 100)
  id: string;

  @ApiProperty({
    description: 'Tipo de comando de negocio.',
    example: 'order.create',
  })
  @IsString()
  @Length(1, 100)
  kind: string;

  @ApiProperty({
    description: 'Contenido específico del comando. Lo valida el dominio.',
    type: 'object',
    additionalProperties: true,
    example: {
      clientId: '00000000-0000-4000-8000-000000000000',
      lines: [{ variantId: '00000000-0000-4000-8000-000000000001', quantity: 1 }],
      paymentMode: 'now',
      method: 'cash',
    },
  })
  @IsObject()
  payload: Record<string, unknown>;
}

export class SyncDto {
  @ApiProperty({
    type: [CommandDto],
    description: 'Comandos pendientes del dispositivo (máximo 500).',
  })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => CommandDto)
  commands: CommandDto[];
}
