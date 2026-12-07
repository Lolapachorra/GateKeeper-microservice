import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import ApplicationEnv from './config/env.js';
import * as Database from './infra/database/index.js';
import { ExceptionsFilter } from './infra/shared/helpers/exceptions-filter.helper.js';

async function bootstrap() {
  await Database.connect();

  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: '*' });

  if (ApplicationEnv.AppEnv !== 'production') {
    const config = new DocumentBuilder()
      .setVersion('1.0')
      .setTitle('Api Gatekeeper')
      .addBearerAuth()
      .addBasicAuth({ type: 'http', scheme: 'basic' }, 'client')
      .setDescription('API Oauth Gatekeeper')
      .build();
    const documentFactory = () => SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api', app, documentFactory);
  }

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new ExceptionsFilter());

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
