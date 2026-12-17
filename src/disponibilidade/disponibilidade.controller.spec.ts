import { DisponibilidadeController } from './disponibilidade.controller';

describe('DisponibilidadeController', () => {
  let controller: DisponibilidadeController;
  let service: any;
  const req = { user: { userId: 'u1', papel: 'PROFISSIONAL' } };

  beforeEach(() => {
    service = {
      salvar: jest.fn().mockResolvedValue('salvo'),
      listar: jest.fn().mockResolvedValue('lista'),
      gradeSemana: jest.fn().mockResolvedValue('grade'),
      editarSlot: jest.fn().mockResolvedValue('slot'),
    };
    controller = new DisponibilidadeController(service);
  });

  it('salvar delega userId e dados', async () => {
    await controller.salvar(req, { dias: ['SEG'] } as any);
    expect(service.salvar).toHaveBeenCalledWith('u1', { dias: ['SEG'] });
  });

  it('listar delega', async () => {
    await controller.listar(req);
    expect(service.listar).toHaveBeenCalledWith('u1');
  });

  it('grade delega userId e inicio', async () => {
    await controller.grade(req, '2026-05-04');
    expect(service.gradeSemana).toHaveBeenCalledWith('u1', '2026-05-04');
  });

  it('editarSlot delega userId e dados', async () => {
    await controller.editarSlot(req, { data: '2026-05-10', acao: 'FECHAR' } as any);
    expect(service.editarSlot).toHaveBeenCalledWith('u1', { data: '2026-05-10', acao: 'FECHAR' });
  });
});
