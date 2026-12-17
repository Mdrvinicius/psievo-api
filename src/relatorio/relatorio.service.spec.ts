// mocka o PdfService por fabrica: evita carregar a pdfmake (ESM) durante o teste
jest.mock('../pdf/pdf.service', () => ({
  PdfService: class {
    async gerar() {
      return Buffer.from('%PDF');
    }
  },
}));

import { NotFoundException } from '@nestjs/common';
import { RelatorioService } from './relatorio.service';

function makeDb() {
  return { query: jest.fn(), getClient: jest.fn() };
}

describe('RelatorioService (profissional)', () => {
  let service: RelatorioService;
  let db: ReturnType<typeof makeDb>;
  let pdf: { gerar: jest.Mock };

  beforeEach(() => {
    db = makeDb();
    pdf = { gerar: jest.fn().mockResolvedValue(Buffer.from('%PDF')) };
    service = new RelatorioService(db as any, pdf as any);
  });

  describe('financeiro', () => {
    it('lanca NotFound se o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.financeiro('u1')).rejects.toThrow(NotFoundException);
    });

    it.each([
      // faturado, %, -> comissao, liquido
      [1000, 30, 300, 700],
      [1000, 0, 0, 1000],
      [1500, 25, 375, 1125],
      [3600, 30, 1080, 2520],
    ])('faturado %i com %i%% -> comissao %i e liquido %i', async (faturado, perc, comissao, liquido) => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'p1' }] })
        .mockResolvedValueOnce({
          rows: [{ origem: 'Clinica X', faturado: String(faturado), comissao_percentual: String(perc), recebido: '0', pendente: String(faturado) }],
        });
      const r = await service.financeiro('u1', '2026-11');
      expect(r.origens[0].comissao).toBe(comissao);
      expect(r.origens[0].liquido).toBe(liquido);
      expect(r.totais.faturamento).toBe(faturado);
      expect(r.totais.liquido).toBe(liquido);
    });

    it('soma os totais de varias origens', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'p1' }] })
        .mockResolvedValueOnce({
          rows: [
            { origem: 'Clinica A', faturado: '1000', comissao_percentual: '30', recebido: '1000', pendente: '0' },
            { origem: 'Autônomo', faturado: '500', comissao_percentual: '0', recebido: '0', pendente: '500' },
          ],
        });
      const r = await service.financeiro('u1');
      expect(r.totais.faturamento).toBe(1500);
      expect(r.totais.recebido).toBe(1000);
      expect(r.totais.pendente).toBe(500);
      expect(r.totais.liquido).toBe(1200); // 700 + 500
    });
  });

  describe('atendimento', () => {
    it('lanca NotFound se o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.atendimento('u1')).rejects.toThrow(NotFoundException);
    });

    it.each([
      // realizados, faltas -> taxa
      [9, 1, 90],
      [85, 6, 93.4],
      [1, 1, 50],
      [0, 0, 0], // sem consultas -> 0 (evita divisao por zero)
    ])('taxa de comparecimento: %i realizados e %i faltas -> %p%%', async (realizados, faltas, taxa) => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'p1' }] })
        .mockResolvedValueOnce({
          rows: [{ origem: 'Clinica X', agendados: realizados + faltas, realizados, cancelados: 0, faltas }],
        });
      const r = await service.atendimento('u1', '2026-11');
      expect(r.totais.taxa_comparecimento).toBe(taxa);
      expect(r.totais.realizados).toBe(realizados);
    });
  });

  describe('PDF', () => {
    it('financeiroPdf monta o documento e chama o PdfService', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'p1' }] })
        .mockResolvedValueOnce({ rows: [{ origem: 'Clinica X', faturado: '1000', comissao_percentual: '30', recebido: '1000', pendente: '0' }] });
      const buf = await service.financeiroPdf('u1', '2026-11');
      expect(pdf.gerar).toHaveBeenCalledTimes(1);
      expect(Buffer.isBuffer(buf)).toBe(true);
    });

    it('atendimentoPdf monta o documento e chama o PdfService', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'p1' }] })
        .mockResolvedValueOnce({ rows: [{ origem: 'Clinica X', agendados: 10, realizados: 9, cancelados: 0, faltas: 1 }] });
      await service.atendimentoPdf('u1');
      expect(pdf.gerar).toHaveBeenCalledTimes(1);
    });
  });
});
