import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  // rawBody: true enables Razorpay webhook HMAC-SHA256 signature verification
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const config = app.get(ConfigService);

  const prefix = config.get<string>('apiPrefix') || 'api/v1';
  const port = config.get<number>('port') || 3000;
  const corsOrigins = config.get<string[]>('corsOrigins') || [];

  app.setGlobalPrefix(prefix);
  app.use(helmet());
  app.enableCors({
    origin: corsOrigins.length > 0 ? corsOrigins : false,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (config.get<boolean>('swaggerEnabled')) {
    const docConfig = new DocumentBuilder()
      .setTitle('Suruchi Sadhan API')
      .setDescription('Multi-Restaurant Food Delivery Marketplace API (v1) — Integer Paise & GeoJSON')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, docConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  app.enableShutdownHooks();
  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`Suruchi Sadhan API listening on http://localhost:${port}/${prefix}`);
  if (config.get<boolean>('swaggerEnabled')) {
    // eslint-disable-next-line no-console
    console.log(`Swagger docs available at http://localhost:${port}/api/docs`);
  }
}

bootstrap();
