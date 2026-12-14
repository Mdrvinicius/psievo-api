import { Module } from '@nestjs/common';
import { RelatorioClinicaController } from './relatorio-clinica.controller';
import { RelatorioClinicaService } from './relatorio-clinica.service';
import { PdfModule } from '../pdf/pdf.module'; 

@Module({
  imports: [PdfModule],
  controllers: [RelatorioClinicaController],
  providers: [RelatorioClinicaService],
})
export class RelatorioClinicaModule {}