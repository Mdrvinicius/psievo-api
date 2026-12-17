import { NotFoundException } from '@nestjs/common';

jest.mock('../pdf/pdf.service', () => ({
  PdfService: class {
    async gerar() {
      return Buffer.from('%PDF-fake');
    }
  },
}));

import { RelatorioClinicaService } from './relatorio-clinica.service';
import { PdfService } from '../pdf/pdf.service';

describe('RelatorioClinicaService', () => {
  let db: { query: jest.Mock };
  let service: RelatorioClinicaService;
  const admin = { rows: [{ id_clinica: 'cli1' }] };

  beforeEach(() => {
    db = { query: jest.fn() };
    service = new RelatorioClinicaService(db as any, new PdfService());
  });

  describe('financeiro', () => {
    it('NotFound quando o usuario nao e admin', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.financeiro('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('calcula comissao, liquido e totais (com mes e profissional)', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({
        rows: [
          { id_profissional: 'p1', profissional: 'Dr A', comissao_percentual: '20', faturado: '1000', recebido: '600', pendente: '400' },
          { id_profissional: 'p2', profissional: 'Dr B', comissao_percentual: '0', faturado: '500', recebido: '500', pendente: '0' },
        ],
      });
      const r = await service.financeiro('u1', '2026-05', 'p1');
      expect(db.query.mock.calls[1][1]).toEqual(['cli1', '2026-05-01', 'p1']);
      expect(r.profissionais[0].comissao).toBe(200);
      expect(r.profissionais[0].liquido).toBe(800);
      expect(r.totais.faturamento).toBe(1500);
      expect(r.totais.parte_clinica).toBe(200);
    });
  });

  describe('atendimento', () => {
    it('NotFound quando o usuario nao e admin', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.atendimento('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('calcula a taxa de comparecimento', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({
        rows: [{ id_profissional: 'p1', profissional: 'Dr A', agendados: 10, realizados: 8, cancelados: 1, faltas: 2 }],
      });
      const r = await service.atendimento('u1', '2026-05');
      expect(r.totais.realizados).toBe(8);
      expect(r.totais.taxa_comparecimento).toBe(80);
    });
    it('filtra por profissional quando informado', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await service.atendimento('u1', '2026-05', 'p1');
      expect(db.query.mock.calls[1][1]).toEqual(['cli1', '2026-05-01', 'p1']);
    });
    it('taxa 0 quando nao ha realizados nem faltas', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({
        rows: [{ id_profissional: 'p1', profissional: 'Dr A', agendados: 0, realizados: 0, cancelados: 0, faltas: 0 }],
      });
      const r = await service.atendimento('u1');
      expect(r.totais.taxa_comparecimento).toBe(0);
    });
  });

  describe('financeiroPdf', () => {
    it('gera o PDF financeiro (monta o documento) com o mes informado', async () => {
      const spy = jest.spyOn(PdfService.prototype, 'gerar');
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id_profissional: 'p1', profissional: 'Dr A', comissao_percentual: '15', faturado: '1000', recebido: '700', pendente: '300' }] })
        .mockResolvedValueOnce({ rows: [{ nome: 'Clinica X' }] }); // nomeClinica
      const buf = await service.financeiroPdf('u1', '2026-05');
      expect(Buffer.isBuffer(buf)).toBe(true);
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('atendimentoPdf', () => {
    it('gera o PDF de atendimento sem mes (usa o mes atual) e sem nome de clinica', async () => {
      const spy = jest.spyOn(PdfService.prototype, 'gerar');
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id_profissional: 'p1', profissional: 'Dr A', agendados: 3, realizados: 2, cancelados: 0, faltas: 1 }] })
        .mockResolvedValueOnce({ rows: [] }); // nomeClinica vazio -> ?? ''
      const buf = await service.atendimentoPdf('u1');
      expect(Buffer.isBuffer(buf)).toBe(true);
      expect(spy).toHaveBeenCalled();
    });
  });
});
