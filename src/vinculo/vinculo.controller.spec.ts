import { VinculoController } from './vinculo.controller';

describe('VinculoController', () => {
  let controller: VinculoController;
  let service: any;
  const req = { user: { userId: 'u1', papel: 'PACIENTE' } };

  beforeEach(() => {
    service = {
      solicitar: jest.fn().mockResolvedValue('solicitado'),
      listarSolicitacoes: jest.fn().mockResolvedValue('solicitacoes'),
      responder: jest.fn().mockResolvedValue('respondido'),
      solicitarClinica: jest.fn().mockResolvedValue('sol-clinica'),
      listarSolicitacoesClinica: jest.fn().mockResolvedValue('sol-clinica-lista'),
      responderClinica: jest.fn().mockResolvedValue('resp-clinica'),
      meusProfissionais: jest.fn().mockResolvedValue('meus-prof'),
      meusProfissionaisClinica: jest.fn().mockResolvedValue('meus-prof-clinica'),
      inativarOuReativar: jest.fn().mockResolvedValue('situacao'),
    };
    controller = new VinculoController(service);
  });

  it('solicitar passa idProfissional', async () => {
    await controller.solicitar(req, { idProfissional: 'prof1' } as any);
    expect(service.solicitar).toHaveBeenCalledWith('u1', 'prof1');
  });

  it('listarSolicitacoes delega', async () => {
    await controller.listarSolicitacoes(req);
    expect(service.listarSolicitacoes).toHaveBeenCalledWith('u1');
  });

  it('responder passa acao convertida', async () => {
    await controller.responder(req, 'v1', { acao: 'ACEITAR' } as any);
    expect(service.responder).toHaveBeenCalledWith('u1', 'v1', 'ACEITAR');
  });

  it('solicitarClinica passa idProfissional', async () => {
    await controller.solicitarClinica(req, { idProfissional: 'prof1' } as any);
    expect(service.solicitarClinica).toHaveBeenCalledWith('u1', 'prof1');
  });

  it('listarSolicitacoesClinica delega', async () => {
    await controller.listarSolicitacoesClinica(req);
    expect(service.listarSolicitacoesClinica).toHaveBeenCalledWith('u1');
  });

  it('responderClinica passa acao', async () => {
    await controller.responderClinica(req, 'v1', { acao: 'RECUSAR' } as any);
    expect(service.responderClinica).toHaveBeenCalledWith('u1', 'v1', 'RECUSAR');
  });

  it('meusProfissionais delega', async () => {
    await controller.meusProfissionais(req);
    expect(service.meusProfissionais).toHaveBeenCalledWith('u1');
  });

  it('meusProfissionaisClinica delega', async () => {
    await controller.meusProfissionaisClinica(req);
    expect(service.meusProfissionaisClinica).toHaveBeenCalledWith('u1');
  });

  it('situacaoVinculo passa acao', async () => {
    await controller.situacaoVinculo(req, 'v1', { acao: 'INATIVAR' } as any);
    expect(service.inativarOuReativar).toHaveBeenCalledWith('u1', 'v1', 'INATIVAR');
  });
});
