import { NestFactory } from '@nestjs/core';
import { ConsoleLogger } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({
      logLevels: ['log', 'error', 'warn', 'debug', 'fatal', 'verbose'],
    }),
  });
  await app.listen(process.env.PORT ?? 3000);
}

bootstrap().catch(err => {
  console.error(err);
  process.exit(1);
});
