import 'reflect-metadata';
import { LEGAL_NOTICE } from '@landreg/contracts';
import { BadRequestException, Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { SESSION_COOKIE } from './common/auth/auth-user';
import { requestIdMiddleware } from './common/request-id.middleware';
import { validationMessages } from './common/validation';
import type { Env } from './config/env';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // The web app proxies /api from localhost; trust its X-Forwarded-For so rate limits see real clients.
  app.set('trust proxy', 'loopback');
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: config.get('WEB_ORIGIN', { infer: true }), credentials: true });
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        new BadRequestException({ code: 'VALIDATION_FAILED', message: validationMessages(errors) }),
    }),
  );
  app.enableShutdownHooks();

  const openApi = new DocumentBuilder()
    .setTitle('Land Registry API')
    .setDescription(`Property ownership history and transaction evidence.\n\n${LEGAL_NOTICE}`)
    .setVersion('1.0')
    .addCookieAuth(SESSION_COOKIE)
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, openApi));

  const port = config.get('API_PORT', { infer: true });
  await app.listen(port);
  Logger.log(`API on http://localhost:${port}/api/v1 — OpenAPI docs at /api/docs`, 'Bootstrap');
}

void bootstrap();
