import { ClinicaController } from './clinica.controller';

describe('ClinicaController', () => {
  let controller: ClinicaController;
  let service: any;
  const req = { user: { userId: 'u1', papel: 'ADMIN' } };

  beforeEach(() => {
    service = {
      solicitar: jest.fn().mockResolvedValue('solicitado'),
      buscar: jest.fn().mockResolvedValue('busca'),
      solicitacoesPendentes: jest.fn().mockResolvedValue('pendentes'),
      responder: jest.fn().mockResolvedValue('respondido'),
      pacientes: jest.fn().mockResolvedValue('pacientes'),
      detalhesPaciente: jest.fn().mockResolvedValue('detalhes'),
      atribuirProfissional: jest.fn().mockResolvedValue('atribuido'),
      removerAtribuicao: jest.fn().mockResolvedValue('removido'),
      desvincularPaciente: jest.fn().mockResolvedValue('desvinculado'),
      minhasClinicas: jest.fn().mockResolvedValue('minhas'),
      consultasPaciente: jest.fn().mockResolvedValue('consultas'),
      resumoPaciente: jest.fn().mockResolvedValue('resumo'),
      definirValorConsulta: jest.fn().mockResolvedValue('valor'),
      pagamentosPaciente: jest.fn().mockResolvedValue('pagamentos'),
      atualizarStatusPagamento: jest.fn().mockResolvedValue('status'),
      profissionaisDaClinica: jest.fn().mockResolvedValue('profissionais'),
      acompanhamento: jest.fn().mockResolvedValue('acompanhamento'),
      detalheProfissional: jest.fn().mockResolvedValue('detalhe-prof'),
      agendaProfissional: jest.fn().mockResolvedValue('agenda-prof'),
      encerrarVinculoProfissional: jest.fn().mockResolvedValue('encerrado'),
    };
    controller = new ClinicaController(service);
  });

  it('solicitar passa idClinica', async () => {
    await controller.solicitar(req, { idClinica: 'cli1' } as any);
    expect(service.solicitar).toHaveBeenCalledWith('u1', 'cli1');
  });

  it('buscar repassa filtros', async () => {
    await controller.buscar({ nome: 'x' } as any);
    expect(service.buscar).toHaveBeenCalledWith({ nome: 'x' });
  });

  it('solicitacoesPendentes delega', async () => {
    await controller.solicitacoesPendentes(req);
    expect(service.solicitacoesPendentes).toHaveBeenCalledWith('u1');
  });

  it('responder passa acao', async () => {
    await controller.responder(req, 'v1', { acao: 'ACEITAR' } as any);
    expect(service.responder).toHaveBeenCalledWith('u1', 'v1', 'ACEITAR');
  });

  it('pacientes repassa filtros', async () => {
    await controller.pacientes(req, { status: 'ATIVO' } as any);
    expect(service.pacientes).toHaveBeenCalledWith('u1', { status: 'ATIVO' });
  });

  it('detalhesPaciente delega', async () => {
    await controller.detalhesPaciente(req, 'pac1');
    expect(service.detalhesPaciente).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('atribuir passa idPaciente e idProfissional', async () => {
    await controller.atribuir(req, 'pac1', { idProfissional: 'prof1' } as any);
    expect(service.atribuirProfissional).toHaveBeenCalledWith('u1', 'pac1', 'prof1');
  });

  it('removerAtribuicao delega', async () => {
    await controller.removerAtribuicao(req, 'atr1');
    expect(service.removerAtribuicao).toHaveBeenCalledWith('u1', 'atr1');
  });

  it('desvincular delega', async () => {
    await controller.desvincular(req, 'pac1');
    expect(service.desvincularPaciente).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('minhasClinicas delega', async () => {
    await controller.minhasClinicas(req);
    expect(service.minhasClinicas).toHaveBeenCalledWith('u1');
  });

  it('consultasPaciente delega', async () => {
    await controller.consultasPaciente(req, 'pac1');
    expect(service.consultasPaciente).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('resumoPaciente delega', async () => {
    await controller.resumoPaciente(req, 'pac1');
    expect(service.resumoPaciente).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('definirValorConsulta passa o valor', async () => {
    await controller.definirValorConsulta(req, 'pac1', { valor: 120 } as any);
    expect(service.definirValorConsulta).toHaveBeenCalledWith('u1', 'pac1', 120);
  });

  it('pagamentosPaciente delega', async () => {
    await controller.pagamentosPaciente(req, 'pac1');
    expect(service.pagamentosPaciente).toHaveBeenCalledWith('u1', 'pac1');
  });

  it('atualizarStatusPagamento passa a acao', async () => {
    await controller.atualizarStatusPagamento(req, 'pag1', { acao: 'PAGAR' } as any);
    expect(service.atualizarStatusPagamento).toHaveBeenCalledWith('u1', 'pag1', 'PAGAR');
  });

  it('profissionaisDaClinica delega com busca', async () => {
    await controller.profissionaisDaClinica(req, 'ana');
    expect(service.profissionaisDaClinica).toHaveBeenCalledWith('u1', 'ana');
  });

  it('acompanhamento delega com mes', async () => {
    await controller.acompanhamento(req, '2026-05');
    expect(service.acompanhamento).toHaveBeenCalledWith('u1', '2026-05');
  });

  it('detalheProfissional delega', async () => {
    await controller.detalheProfissional(req, 'prof1');
    expect(service.detalheProfissional).toHaveBeenCalledWith('u1', 'prof1');
  });

  it('agendaProfissional delega com inicio', async () => {
    await controller.agendaProfissional(req, 'prof1', '2026-05-04');
    expect(service.agendaProfissional).toHaveBeenCalledWith('u1', 'prof1', '2026-05-04');
  });

  it('encerrarVinculoProfissional delega', async () => {
    await controller.encerrarVinculoProfissional(req, 'prof1');
    expect(service.encerrarVinculoProfissional).toHaveBeenCalledWith('u1', 'prof1');
  });
});
