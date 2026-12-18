import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { EmailModule } from './email/email.module';
import { ProfissionalModule } from './profissional/profissional.module';
import { VinculoModule } from './vinculo/vinculo.module';
import { DisponibilidadeModule } from './disponibilidade/disponibilidade.module';
import { AgendamentoModule } from './agendamento/agendamento.module';
import { ClinicaModule } from './clinica/clinica.module';
import { ProntuarioModule } from './prontuario/prontuario.module';   
import { AvisoModule } from './aviso/aviso.module';
import { RelatorioModule } from './relatorio/relatorio.module';
import { RelatorioClinicaModule } from './relatorio-clinica/relatorio-clinica.module';
import { ContaModule } from './conta/conta.module'; 

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), DatabaseModule, AuthModule, EmailModule, ProfissionalModule, VinculoModule, 
    DisponibilidadeModule, AgendamentoModule, ClinicaModule, ProntuarioModule, AvisoModule, RelatorioModule, RelatorioClinicaModule, ContaModule,],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}