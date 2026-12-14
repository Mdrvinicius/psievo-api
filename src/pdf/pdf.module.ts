import { Module } from '@nestjs/common';
import { PdfService } from './pdf.service';

@Module({
  providers: [PdfService],
  exports: [PdfService], // outros modulos (relatorio, clinica) vao usar
})
export class PdfModule {}