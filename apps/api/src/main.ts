import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './common/http';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  app.enableShutdownHooks();
  const port = Number(process.env.PORT) || 4000;
  // Доступ из сети включается явно: HOST=0.0.0.0 и ALLOWED_HOSTS=<имя или IP>
  const host = process.env.HOST || '127.0.0.1';
  await app.listen(port, host);
  new Logger('Bootstrap').log(`API: http://${host}:${port}/api`);
}

void bootstrap();
