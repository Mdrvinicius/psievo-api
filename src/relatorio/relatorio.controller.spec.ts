import { StreamableFile } from '@nestjs/common';
import { RelatorioController } from './relatorio.controller';

describe('RelatorioController', () => {
  let controller: RelatorioController;
  let service: any;
  const req = { user: { userId: 'u1', papel: 'PROFISSIONAL' } };

  beforeEach(() => {
    service = {
      financeiro: jest.fn().mockResolvedValue('fin'),
      atendimento: jest.fn().mockResolvedValue('atd'),
      financeiroPdf: jest.fn().mockResolvedValue(Buffer.from('%PDF-fin')),
      atendimentoPdf: jest.fn().mockResolvedValue(Buffer.from('%PDF-atd')),
    };
    controller = new RelatorioController(service);
  });

  it('financeiro delega mes', async () => {
    await expect(controller.financeiro(req, '2026-05')).resolves.toBe('fin');
    expect(service.financeiro).toHaveBeenCalledWith('u1', '2026-05');
  });

  it('atendimento delega mes', async () => {
    await controller.atendimento(req, '2026-05');
    expect(service.atendimento).toHaveBeenCalledWith('u1', '2026-05');
  });

  it('financeiroPdf seta headers de PDF e devolve StreamableFile', async () => {
    const res = { set: jest.fn() };
    const r = await controller.financeiroPdf(req, '2026-05', res);
    expect(service.financeiroPdf).toHaveBeenCalledWith('u1', '2026-05');
    expect(res.set).toHaveBeenCalledWith(
      expect.objectContaining({ 'Content-Type': 'application/pdf' }),
    );
    expect(r).toBeInstanceOf(StreamableFile);
  });

  it('atendimentoPdf seta headers de PDF e devolve StreamableFile', async () => {
    const res = { set: jest.fn() };
    const r = await controller.atendimentoPdf(req, undefined, res);
    expect(service.atendimentoPdf).toHaveBeenCalledWith('u1', undefined);
    expect(res.set).toHaveBeenCalledWith(
      expect.objectContaining({ 'Content-Type': 'application/pdf' }),
    );
    expect(r).toBeInstanceOf(StreamableFile);
  });
});
