import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ApiExceptionFilter } from './common/api-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ bodyLimit: 8_000_000 }),
  );

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: false }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const whatsappNumberId = config.get<string>('KAPSO_PHONE_NUMBER_ID') ?? '';
  if (whatsappNumberId) {
    console.log(`WhatsApp emisor: ${whatsappNumberId}`);
  }

  if (config.get<boolean>('SWAGGER_ENABLED')) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Controlia API')
        .setDescription(
          'API de la tienda: inventario, pedidos, entregas, pagos, proveedores y tiendas. ' +
            'Autenticación con el access token de Supabase.',
        )
        .setVersion('1.0')
        .addBearerAuth(
          {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'Access token de Supabase (usuario autenticado).',
          },
          'supabase-jwt',
        )
        .addTag('Health', 'Estado del servicio')
        .addTag('Shop', 'Tienda y comandos de negocio')
        .addTag('Users', 'Accesos compartidos')
        .build(),
    );
    SwaggerModule.setup('v1/docs', app, document, {
      jsonDocumentUrl: 'v1/docs-json',
    });
  }

  const port = config.get<number>('PORT') ?? 3001;
  await app.listen({ port, host: '0.0.0.0' });
  console.log(`Controlia API escuchando en http://localhost:${port}/v1`);
}

void bootstrap();
