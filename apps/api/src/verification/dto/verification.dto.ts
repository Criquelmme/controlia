import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';

export type VerificationChannel = 'email' | 'whatsapp';

const CHANNEL_MESSAGE = 'El canal debe ser email o whatsapp.';

export class StartVerificationDto {
  @ApiProperty({
    example: 'email',
    description: 'Canal por el que se envía el código: correo o WhatsApp.',
  })
  @IsIn(['email', 'whatsapp'], { message: CHANNEL_MESSAGE })
  channel: VerificationChannel;

  @ApiProperty({
    required: false,
    description: 'Token de Cloudflare Turnstile (obligatorio si la API lo exige).',
  })
  @IsOptional()
  @IsString()
  @Length(0, 4096)
  captchaToken?: string;
}

export class CheckVerificationDto {
  @ApiProperty({ example: 'email', description: 'Canal del código a validar.' })
  @IsIn(['email', 'whatsapp'], { message: CHANNEL_MESSAGE })
  channel: VerificationChannel;

  @ApiProperty({ example: '482913' })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: 'El código tiene 6 dígitos.' })
  code: string;
}
