import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';        // <-- NOVO

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

    app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:5173',   // <-- MUDOU: em producao usa FRONTEND_URL do .env
    credentials: true,
  });
 

   app.useGlobalPipes(                                   // <-- NOVO
    new ValidationPipe({                                // <-- NOVO
      whitelist: true,                                  // <-- NOVO
      forbidNonWhitelisted: true,                       // <-- NOVO
    }),                                                 // <-- NOVO
  );                                                     // <-- NOVO

  await app.listen(process.env.PORT ?? 3000);
}

 

void bootstrap();
