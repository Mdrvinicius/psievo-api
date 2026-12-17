import { ProntuarioController } from './prontuario.controller';

describe('ProntuarioController', () => {
  let controller: ProntuarioController;
  let service: any;
  const req = { user: { userId: 'u1', papel: 'PROFISSIONAL' } };

  beforeEach(() => {
    service = {
      listarProntuarios: jest.fn().mockResolvedValue('lista'),
      abrirProntuario: jest.fn().mockResolvedValue('aberto'),
      atendimentosSemEvolucao: jest.fn().mockResolvedValue('atendimentos'),
      criarEvolucao: jest.fn().mockResolvedValue('evolucao'),
      editarEvolucao: jest.fn().mockResolvedValue('editada'),
    };
    controller = new ProntuarioController(service);
  });

  it('listar repassa filtros status e busca', async () => {
    await controller.listar(req, 'ATIVO', 'joao');
    expect(service.listarProntuarios).toHaveBeenCalledWith('u1', { status: 'ATIVO', busca: 'joao' });
  });

  it('abrir delega userId e idPaciente', async () => {
    await controller.abrir(req, 'pac1');
    expect(service.abrirProntuario).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('atendimentos delega', async () => {
    await controller.atendimentos(req, 'pac1');
    expect(service.atendimentosSemEvolucao).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('criarEvolucao delega userId, idPaciente e dados', async () => {
    await controller.criarEvolucao(req, 'pac1', { conteudo: 'texto' } as any);
    expect(service.criarEvolucao).toHaveBeenCalledWith('u1', 'pac1', { conteudo: 'texto' });
  });

  it('editarEvolucao passa apenas o conteudo', async () => {
    await controller.editarEvolucao(req, 'ev1', { conteudo: 'novo' } as any);
    expect(service.editarEvolucao).toHaveBeenCalledWith('u1', 'ev1', 'novo');
  });
});
