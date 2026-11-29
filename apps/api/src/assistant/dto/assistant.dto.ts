import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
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

export class AssistantTestDto {
  @ApiProperty({ enum: Object.keys(PROVIDERS), example: 'openai' })
  @IsIn(Object.keys(PROVIDERS))
  provider: ProviderId;

  @ApiPropertyOptional({ example: 'gpt-4.1-mini' })
  @IsString()
  @MaxLength(120)
  @Matches(/^[A-Za-z0-9._:/-]+$/, { message: 'Modelo inválido.' })
  model: string;
}
