import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/session-user';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { AssistantService } from './assistant.service';
import {
  AssistantChatDto,
  AssistantPostReviewDto,
  AssistantScanDto,
  AssistantTestDto,
} from './dto/assistant.dto';

@ApiTags('Assistant')
@ApiBearerAuth('supabase-jwt')
@ApiHeader({
  name: 'X-LLM-Key',
  required: true,
  description: 'API key del proveedor del modelo. No se guarda ni se registra.',
})
@UseGuards(SupabaseAuthGuard)
@Controller('v1/assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Post('chat')
  @ApiOperation({
    summary: 'Preguntar al asistente sobre la tienda (solo lectura)',
  })
  @ApiOkResponse({
    schema: {
      example: {
        answer: 'Hoy registras 2 pedidos pagados por $38.000.',
        toolsUsed: ['sales_report'],
        usage: { prompt_tokens: 800, completion_tokens: 120 },
      },
    },
  })
  chat(
    @CurrentUser() user: SessionUser,
    @Headers('x-llm-key') key: string | undefined,
    @Body() body: AssistantChatDto,
  ) {
    if (!key || !key.trim() || key.length > 400) {
      throw new BadRequestException(
        'Falta la API key del proveedor (X-LLM-Key).',
      );
    }
    return this.assistant.chat(user.shopOwnerId, key.trim(), body);
  }

  @Post('scan')
  @ApiOperation({
    summary: 'Extraer datos de una foto para registrar un proveedor o producto',
  })
  @ApiOkResponse({
    schema: {
      example: {
        kind: 'product',
        summary: 'Bebida gaseosa de 1,5 litros',
        confidence: 'high',
        visibleText: 'BEBIDA COLA 1.5 L',
        fields: {
          name: 'Bebida cola 1,5 L',
          category: 'bebidas',
          barcode: '7801234567890',
          unit: 'l',
          suggestedPrice: 1990,
          attributes: [{ name: 'contenido', value: '1,5 L' }],
        },
      },
    },
  })
  scan(
    @Headers('x-llm-key') key: string | undefined,
    @Body() body: AssistantScanDto,
  ) {
    if (!key || !key.trim() || key.length > 400) {
      throw new BadRequestException(
        'Falta la API key del proveedor (X-LLM-Key).',
      );
    }
    return this.assistant.scan(key.trim(), body);
  }

  @Post('post-review')
  @ApiOperation({
    summary: 'Analizar una publicación de RRSS y recomendar mejoras (no guarda nada)',
  })
  @ApiOkResponse({
    schema: {
      example: {
        summary: 'Texto claro con llamada a la acción.',
        textSuggestion: 'Llegaron las bolsas kraft 🛍️ Escríbenos para reservar la tuya.',
        improvements: [
          'Acerca el encuadre para que las bolsas ocupen más de la imagen.',
          'Agrega un llamado a la acción con el precio o cómo comprar.',
        ],
        hashtags: ['#bolsaskraft', '#emprendimiento'],
        imageFeedback: 'La imagen se ve bien; considera más luz.',
        recommendedDate: '2026-12-21',
        orderAdvice: 'Publícala a media mañana.',
        warnings: [],
        confidence: 'high',
        usage: { prompt_tokens: 500, completion_tokens: 150 },
      },
    },
  })
  postReview(
    @Headers('x-llm-key') key: string | undefined,
    @Body() body: AssistantPostReviewDto,
  ) {
    if (!key || !key.trim() || key.length > 400) {
      throw new BadRequestException(
        'Falta la API key del proveedor (X-LLM-Key).',
      );
    }
    return this.assistant.postReview(key.trim(), body);
  }

  @Post('test')
  @ApiOperation({ summary: 'Probar la API key del proveedor' })
  test(
    @Headers('x-llm-key') key: string | undefined,
    @Body() body: AssistantTestDto,
  ) {
    if (!key || !key.trim() || key.length > 400) {
      throw new BadRequestException(
        'Falta la API key del proveedor (X-LLM-Key).',
      );
    }
    return this.assistant.test(key.trim(), body);
  }
}
