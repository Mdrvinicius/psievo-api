import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { EmailModule } from './email/email.module';
import { ProfissionalModule } from './profissional/profissional.module';
import { VinculoModule } from './vinculo/vinculo.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), DatabaseModule, AuthModule, EmailModule, ProfissionalModule, VinculoModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}