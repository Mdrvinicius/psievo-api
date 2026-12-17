import { AgendamentoController } from './agendamento.controller';

describe('AgendamentoController', () => {
  let controller: AgendamentoController;
  let service: any;
  const req = { user: { userId: 'u1', papel: 'PACIENTE' } };

  beforeEach(() => {
    service = {
      horariosDisponiveis: jest.fn().mockResolvedValue('horarios'),
      criar: jest.fn().mockResolvedValue('criado'),
      responder: jest.fn().mockResolvedValue('respondido'),
      pendentes: jest.fn().mockResolvedValue('pendentes'),
      agendaDoProfissional: jest.fn().mockResolvedValue('agenda'),
      realizar: jest.fn().mockResolvedValue('realizado'),
      faltar: jest.fn().mockResolvedValue('falta'),
      cancelar: jest.fn().mockResolvedValue('cancelado'),
      reagendar: jest.fn().mockResolvedValue('reagendado'),
      meusHorarios: jest.fn().mockResolvedValue('meus-horarios'),
      meusAgendamentos: jest.fn().mockResolvedValue('meus'),
      solicitarReagendamento: jest.fn().mockResolvedValue('sol-reag'),
      solicitarCancelamento: jest.fn().mockResolvedValue('sol-canc'),
      solicitacoesConsulta: jest.fn().mockResolvedValue('solicitacoes'),
      responderSolicitacao: jest.fn().mockResolvedValue('resp-sol'),
    };
    controller = new AgendamentoController(service);
  });

  it('horarios delega passando idClinica quando informado', async () => {
    await expect(controller.horarios(req, 'prof1', '2026-05-10', 'cli1')).resolves.toBe('horarios');
    expect(service.horariosDisponiveis).toHaveBeenCalledWith('u1', 'prof1', '2026-05-10', 'cli1');
  });

  it('horarios converte idClinica ausente em null', async () => {
    await controller.horarios(req, 'prof1', '2026-05-10', undefined);
    expect(service.horariosDisponiveis).toHaveBeenCalledWith('u1', 'prof1', '2026-05-10', null);
  });

  it('criar delega userId e dados', async () => {
    const dados: any = { idProfissional: 'p', data: '2026-05-10', horaInicio: '09:00', horaFim: '10:00' };
    await expect(controller.criar(req, dados)).resolves.toBe('criado');
    expect(service.criar).toHaveBeenCalledWith('u1', dados);
  });

  it('responder passa a acao do corpo', async () => {
    await controller.responder(req, 'ag1', { acao: 'CONFIRMAR' } as any);
    expect(service.responder).toHaveBeenCalledWith('u1', 'ag1', 'CONFIRMAR');
  });

  it('pendentes delega', async () => {
    await expect(controller.pendentes(req)).resolves.toBe('pendentes');
    expect(service.pendentes).toHaveBeenCalledWith('u1');
  });

  it('agenda delega com data opcional', async () => {
    await controller.agenda(req, '2026-05-10');
    expect(service.agendaDoProfissional).toHaveBeenCalledWith('u1', '2026-05-10');
  });

  it('realizar delega', async () => {
    await controller.realizar(req, 'ag1');
    expect(service.realizar).toHaveBeenCalledWith('u1', 'ag1');
  });

  it('faltar delega', async () => {
    await controller.faltar(req, 'ag1');
    expect(service.faltar).toHaveBeenCalledWith('u1', 'ag1');
  });

  it('cancelar delega', async () => {
    await controller.cancelar(req, 'ag1');
    expect(service.cancelar).toHaveBeenCalledWith('u1', 'ag1');
  });

  it('reagendar delega userId, id e dados', async () => {
    const dados: any = { data: '2026-05-10', horaInicio: '09:00', horaFim: '10:00' };
    await controller.reagendar(req, 'ag1', dados);
    expect(service.reagendar).toHaveBeenCalledWith('u1', 'ag1', dados);
  });

  it('meusHorarios delega com ignorar', async () => {
    await controller.meusHorarios(req, '2026-05-10', 'ag9');
    expect(service.meusHorarios).toHaveBeenCalledWith('u1', '2026-05-10', 'ag9');
  });

  it('meus delega com aba', async () => {
    await controller.meus(req, 'HISTORICO');
    expect(service.meusAgendamentos).toHaveBeenCalledWith('u1', 'HISTORICO');
  });

  it('solicitarReagendamento delega', async () => {
    const dados: any = { data: '2026-05-10', horaInicio: '09:00', horaFim: '10:00' };
    await controller.solicitarReagendamento(req, 'ag1', dados);
    expect(service.solicitarReagendamento).toHaveBeenCalledWith('u1', 'ag1', dados);
  });

  it('solicitarCancelamento delega', async () => {
    await controller.solicitarCancelamento(req, 'ag1');
    expect(service.solicitarCancelamento).toHaveBeenCalledWith('u1', 'ag1');
  });

  it('solicitacoes delega', async () => {
    await controller.solicitacoes(req);
    expect(service.solicitacoesConsulta).toHaveBeenCalledWith('u1');
  });

  it('responderSolicitacao passa a acao', async () => {
    await controller.responderSolicitacao(req, 's1', { acao: 'ACEITAR' } as any);
    expect(service.responderSolicitacao).toHaveBeenCalledWith('u1', 's1', 'ACEITAR');
  });
});
