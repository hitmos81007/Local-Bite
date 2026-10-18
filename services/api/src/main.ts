import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS with allowlist from env
  const allowlist = (
    process.env.WEB_ORIGIN_ALLOWLIST || 'http://localhost:3000,http://localhost:3001'
  ).split(',');
  app.enableCors({
    origin: allowlist,
    credentials: true,
  });

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`LocalBite API Gateway running on port ${port}`);
}

bootstrap();
