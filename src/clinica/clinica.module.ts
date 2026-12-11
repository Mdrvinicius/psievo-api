import { Module } from '@nestjs/common';
import { ClinicaService } from './clinica.service';
import { ClinicaController } from './clinica.controller';
import { DisponibilidadeModule } from '../disponibilidade/disponibilidade.module';

@Module({
   imports: [DisponibilidadeModule],
  providers: [ClinicaService],
  controllers: [ClinicaController]
})
export class ClinicaModule {}
