import { Injectable } from '@nestjs/common';


// pdfmake 0.3.x nao tem types atualizados -> require com any pra nao brigar com o TS
const pdfmake: any = require('pdfmake');
const Roboto = require('pdfmake/fonts/Roboto');
pdfmake.addFonts(Roboto);

@Injectable()
export class PdfService {
  // recebe a definicao do documento (layout + dados ja prontos) e devolve o Buffer do PDF
  async gerar(docDefinition: any): Promise<Buffer> {
    return pdfmake.createPdf(docDefinition).getBuffer();
  }
}