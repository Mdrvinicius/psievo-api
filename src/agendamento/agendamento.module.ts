import { Module } from '@nestjs/common';
import { AgendamentoService } from './agendamento.service';
import { AgendamentoController } from './agendamento.controller';
import { DisponibilidadeModule } from '../disponibilidade/disponibilidade.module';

@Module({
  imports: [DisponibilidadeModule], 
  providers: [AgendamentoService],
  controllers: [AgendamentoController]
})
export class AgendamentoModule {}
