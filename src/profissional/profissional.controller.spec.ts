import { ProfissionalController } from './profissional.controller';

describe('ProfissionalController', () => {
  let controller: ProfissionalController;
  let service: any;
  const req = { user: { userId: 'u1', papel: 'PROFISSIONAL' } };

  beforeEach(() => {
    service = {
      buscar: jest.fn().mockResolvedValue('busca'),
      pacientesDoProfissional: jest.fn().mockResolvedValue('pacientes'),
      detalhePacienteProfissional: jest.fn().mockResolvedValue('detalhe'),
      resumoPacienteProfissional: jest.fn().mockResolvedValue('resumo'),
      consultasPacienteProfissional: jest.fn().mockResolvedValue('consultas'),
      pagamentosPacienteProfissional: jest.fn().mockResolvedValue('pagamentos'),
      definirValorConsultaProfissional: jest.fn().mockResolvedValue('valor'),
      atualizarStatusPagamentoProfissional: jest.fn().mockResolvedValue('status'),
      desvincularPacienteProfissional: jest.fn().mockResolvedValue('desvinculado'),
      criarPacienteGerado: jest.fn().mockResolvedValue('gerado'),
    };
    controller = new ProfissionalController(service);
  });

  it('buscar repassa os filtros', async () => {
    await controller.buscar({ nome: 'ana' } as any);
    expect(service.buscar).toHaveBeenCalledWith({ nome: 'ana' });
  });

  it('pacientes repassa filtros status e busca', async () => {
    await controller.pacientes(req, 'ATIVO', 'joao');
    expect(service.pacientesDoProfissional).toHaveBeenCalledWith('u1', { status: 'ATIVO', busca: 'joao' });
  });

  it('detalhePaciente delega', async () => {
    await controller.detalhePaciente(req, 'pac1');
    expect(service.detalhePacienteProfissional).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('resumoPaciente delega', async () => {
    await controller.resumoPaciente(req, 'pac1');
    expect(service.resumoPacienteProfissional).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('consultasPaciente delega', async () => {
    await controller.consultasPaciente(req, 'pac1');
    expect(service.consultasPacienteProfissional).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('pagamentosPaciente delega', async () => {
    await controller.pagamentosPaciente(req, 'pac1');
    expect(service.pagamentosPacienteProfissional).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('definirValorConsulta passa o valor do corpo', async () => {
    await controller.definirValorConsulta(req, 'pac1', { valor: 150 } as any);
    expect(service.definirValorConsultaProfissional).toHaveBeenCalledWith('u1', 'pac1', 150);
  });

  it('atualizarStatusPagamento passa a acao', async () => {
    await controller.atualizarStatusPagamento(req, 'pag1', { acao: 'PAGAR' } as any);
    expect(service.atualizarStatusPagamentoProfissional).toHaveBeenCalledWith('u1', 'pag1', 'PAGAR');
  });

  it('desvincular delega', async () => {
    await controller.desvincular(req, 'pac1');
    expect(service.desvincularPacienteProfissional).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('criarPacienteGerado delega userId e dados', async () => {
    await controller.criarPacienteGerado(req, { nome: 'Novo' } as any);
    expect(service.criarPacienteGerado).toHaveBeenCalledWith('u1', { nome: 'Novo' });
  });
});
