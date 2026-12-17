import { PdfService } from './pdf.service';

describe('PdfService', () => {
  let service: PdfService;

  beforeEach(() => {
    service = new PdfService();
  });

  it('gerar produz um Buffer de PDF a partir da definicao do documento', async () => {
    const doc = {
      content: ['Relatorio de teste', { text: 'linha', fontSize: 10 }],
      defaultStyle: { font: 'Roboto' },
    };
    const buffer = await service.gerar(doc);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
  });
});
