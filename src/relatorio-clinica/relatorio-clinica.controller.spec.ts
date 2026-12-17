import { StreamableFile } from '@nestjs/common';
import { RelatorioClinicaController } from './relatorio-clinica.controller';

describe('RelatorioClinicaController', () => {
  let controller: RelatorioClinicaController;
  let service: any;
  const req = { user: { userId: 'adm1', papel: 'ADMIN' } };

  beforeEach(() => {
    service = {
      financeiro: jest.fn().mockResolvedValue('fin'),
      atendimento: jest.fn().mockResolvedValue('atd'),
      financeiroPdf: jest.fn().mockResolvedValue(Buffer.from('%PDF-fin')),
      atendimentoPdf: jest.fn().mockResolvedValue(Buffer.from('%PDF-atd')),
    };
    controller = new RelatorioClinicaController(service);
  });

  it('financeiro delega mes e profissional', async () => {
    await controller.financeiro(req, '2026-05', 'prof1');
    expect(service.financeiro).toHaveBeenCalledWith('adm1', '2026-05', 'prof1');
  });

  it('atendimento delega mes e profissional', async () => {
    await controller.atendimento(req, '2026-05', 'prof1');
    expect(service.atendimento).toHaveBeenCalledWith('adm1', '2026-05', 'prof1');
  });

  it('financeiroPdf seta headers e devolve StreamableFile', async () => {
    const res = { set: jest.fn() };
    const r = await controller.financeiroPdf(req, '2026-05', 'prof1', res);
    expect(service.financeiroPdf).toHaveBeenCalledWith('adm1', '2026-05', 'prof1');
    expect(res.set).toHaveBeenCalledWith(
      expect.objectContaining({ 'Content-Type': 'application/pdf' }),
    );
    expect(r).toBeInstanceOf(StreamableFile);
  });

  it('atendimentoPdf seta headers e devolve StreamableFile', async () => {
    const res = { set: jest.fn() };
    const r = await controller.atendimentoPdf(req, undefined, undefined, res);
    expect(service.atendimentoPdf).toHaveBeenCalledWith('adm1', undefined, undefined);
    expect(res.set).toHaveBeenCalledWith(
      expect.objectContaining({ 'Content-Type': 'application/pdf' }),
    );
    expect(r).toBeInstanceOf(StreamableFile);
  });
});
