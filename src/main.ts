import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import ApplicationEnv from './config/env';
import * as Database from './infra/database';
import { ExceptionsFilter } from './infra/shared/helpers/exceptions-filter.helper';

async function bootstrap() {
  await Database.connect();

  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: '*' });

  if (ApplicationEnv.AppEnv !== 'production') {
    const config = new DocumentBuilder()
      .setVersion('1.0')
      .setTitle('Api do UCam - V2')
      .addBearerAuth()
      .setDescription('API V2 do UCam')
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
