import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const PROVIDERS = {
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  deepseek: 'https://api.deepseek.com/v1',
  mistral: 'https://api.mistral.ai/v1',
  together: 'https://api.together.xyz/v1',
} as const;

export type ProviderId = keyof typeof PROVIDERS;

export class ChatMessageDto {
  @ApiProperty({ enum: ['user', 'assistant'], example: 'user' })
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @ApiProperty({ example: '¿Qué se vendió hoy?' })
  @IsString()
  @MaxLength(4000)
  content: string;
}

export class AssistantChatDto {
  @ApiProperty({
    enum: Object.keys(PROVIDERS),
    example: 'openai',
    description: 'Proveedor compatible con OpenAI.',
  })
  @IsIn(Object.keys(PROVIDERS))
  provider: ProviderId;

  @ApiProperty({ example: 'gpt-4.1-mini' })
  @IsString()
  @MaxLength(120)
  @Matches(/^[A-Za-z0-9._:/-]+$/, { message: 'Modelo inválido.' })
  model: string;

  @ApiProperty({
    type: [ChatMessageDto],
    description: 'Historial de la conversación (máximo 30 mensajes).',
  })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ChatMessageDto)
  messages: ChatMessageDto[];
}

export const SCAN_KINDS = ['supplier', 'product'] as const;
export type ScanKind = (typeof SCAN_KINDS)[number];

export class AssistantScanDto {
  @ApiProperty({ enum: Object.keys(PROVIDERS), example: 'deepseek' })
  @IsIn(Object.keys(PROVIDERS))
  provider: ProviderId;

  @ApiProperty({ example: 'deepseek-flash' })
  @IsString()
  @MaxLength(120)
  @Matches(/^[A-Za-z0-9._:/-]+$/, { message: 'Modelo inválido.' })
  model: string;

  @ApiProperty({ enum: SCAN_KINDS, example: 'product' })
  @IsIn(SCAN_KINDS)
  kind: ScanKind;

  @ApiProperty({
    description: 'Imagen como data URL base64 (JPEG, PNG, WebP o GIF).',
    example: 'data:image/jpeg;base64,/9j/4AAQSkZJRg...',
  })
  @IsString()
  @MaxLength(8_000_000)
  @Matches(/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/, {
    message: 'Imagen inválida: usa un data URL JPEG, PNG, WebP o GIF.',
  })
  image: string;
}

export class AssistantPostReviewDto {
  @ApiProperty({ enum: Object.keys(PROVIDERS), example: 'deepseek' })
  @IsIn(Object.keys(PROVIDERS))
  provider: ProviderId;

  @ApiProperty({ example: 'deepseek-flash' })
  @IsString()
  @MaxLength(120)
  @Matches(/^[A-Za-z0-9._:/-]+$/, { message: 'Modelo inválido.' })
  model: string;

  @ApiPropertyOptional({
    description: 'Texto de la publicación (opcional si se envía imagen).',
    example: 'Llegaron las bolsas kraft 🛍️',
  })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  text?: string;

  @ApiProperty({
    description: 'Fecha de publicación planificada (AAAA-MM-DD).',
    example: '2026-12-20',
  })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Fecha inválida: usa AAAA-MM-DD.' })
  date: string;

  @ApiPropertyOptional({
    description: 'Imagen como data URL base64 (JPEG, PNG o WebP).',
    example: 'data:image/jpeg;base64,/9j/4AAQSkZJRg...',
  })
  @IsOptional()
  @IsString()
  @MaxLength(8_000_000)
  @Matches(/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, {
    message: 'Imagen inválida: usa un data URL JPEG, PNG o WebP.',
  })
  image?: string;
}

export class AssistantTestDto {
  @ApiProperty({ enum: Object.keys(PROVIDERS), example: 'openai' })
  @IsIn(Object.keys(PROVIDERS))
  provider: ProviderId;

  @ApiProperty({ example: 'gpt-4.1-mini' })
  @IsString()
  @MaxLength(120)
  @Matches(/^[A-Za-z0-9._:/-]+$/, { message: 'Modelo inválido.' })
  model: string;
}
