import { Module } from '@nestjs/common';
import { RelatorioController } from './relatorio.controller';
import { RelatorioService } from './relatorio.service';
import { PdfModule } from '../pdf/pdf.module'; 

@Module({
  imports: [PdfModule],
  controllers: [RelatorioController],
  providers: [RelatorioService],
})
export class RelatorioModule {}