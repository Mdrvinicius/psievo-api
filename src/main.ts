import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';        // <-- NOVO

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
 

   app.useGlobalPipes(                                   // <-- NOVO
    new ValidationPipe({                                // <-- NOVO
      whitelist: true,                                  // <-- NOVO
      forbidNonWhitelisted: true,                       // <-- NOVO
    }),                                                 // <-- NOVO
  );                                                     // <-- NOVO

  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
