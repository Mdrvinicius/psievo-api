import {
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { AgendamentoService } from './agendamento.service';

type QueryMock = jest.Mock;

describe('AgendamentoService', () => {
  let db: { query: QueryMock; getClient: jest.Mock };
  let dispo: { horariosDoDia: jest.Mock };
  let service: AgendamentoService;
  let client: { query: jest.Mock; release: jest.Mock };

  beforeEach(() => {
    client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
    db = { query: jest.fn(), getClient: jest.fn().mockResolvedValue(client) };
    dispo = { horariosDoDia: jest.fn() };
    service = new AgendamentoService(db as any, dispo as any);
  });

  // ---------- horariosDisponiveis + validarAcesso ----------
  describe('horariosDisponiveis', () => {
    it('lanca NotFound quando o paciente nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.horariosDisponiveis('u1', 'prof1', '2026-05-10', null)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('autonomo: lanca Forbidden sem vinculo ativo', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] }) // paciente
        .mockResolvedValueOnce({ rows: [] }); // vinculo
      await expect(service.horariosDisponiveis('u1', 'prof1', '2026-05-10', null)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('autonomo: retorna horarios quando tem vinculo ativo', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '09:00', disponivel: true }]);
      const r = await service.horariosDisponiveis('u1', 'prof1', '2026-05-10', null);
      expect(dispo.horariosDoDia).toHaveBeenCalledWith('prof1', '2026-05-10');
      expect(r).toHaveLength(1);
    });

    it('clinica: lanca Forbidden sem atribuicao ativa', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [] }); // atribuicao
      await expect(service.horariosDisponiveis('u1', 'prof1', '2026-05-10', 'cli1')).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('clinica: retorna horarios com atribuicao ativa', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'a1' }] });
      dispo.horariosDoDia.mockResolvedValue([]);
      await service.horariosDisponiveis('u1', 'prof1', '2026-05-10', 'cli1');
      expect(dispo.horariosDoDia).toHaveBeenCalled();
    });
  });

  // ---------- criar ----------
  describe('criar', () => {
    const dados = { idProfissional: 'prof1', data: '2026-05-10', horaInicio: '09:00', horaFim: '10:00' };

    it('lanca NotFound quando o paciente nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.criar('u1', dados)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('lanca BadRequest quando o horario nao existe no dia', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '10:00', disponivel: true }]);
      await expect(service.criar('u1', dados)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lanca Conflict quando o horario nao esta disponivel', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '09:00', disponivel: false }]);
      await expect(service.criar('u1', dados)).rejects.toBeInstanceOf(ConflictException);
    });

    it('cria o agendamento quando tudo esta ok', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'AGENDADO' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '09:00', disponivel: true }]);
      const r = await service.criar('u1', dados);
      expect(r.id).toBe('ag1');
    });

    it('traduz erro 23505 em Conflict (corrida de dois pacientes)', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1' }] })
        .mockRejectedValueOnce({ code: '23505' });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '09:00', disponivel: true }]);
      await expect(service.criar('u1', dados)).rejects.toBeInstanceOf(ConflictException);
    });

    it('repassa erro desconhecido do banco', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1' }] })
        .mockRejectedValueOnce({ code: '99999' });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '09:00', disponivel: true }]);
      await expect(service.criar('u1', dados)).rejects.toMatchObject({ code: '99999' });
    });
  });

  // ---------- responder ----------
  describe('responder', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.responder('u1', 'ag1', 'CONFIRMAR')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('NotFound quando o agendamento nao existe', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [] });
      await expect(service.responder('u1', 'ag1', 'CONFIRMAR')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('Conflict quando o agendamento ja foi respondido', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CONFIRMADO' }] });
      await expect(service.responder('u1', 'ag1', 'CONFIRMAR')).rejects.toBeInstanceOf(ConflictException);
    });

    it('CONFIRMAR grava CONFIRMADO', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'AGENDADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CONFIRMADO' }] });
      const r = await service.responder('u1', 'ag1', 'CONFIRMAR');
      expect(r.status).toBe('CONFIRMADO');
      expect(db.query.mock.calls[2][1]).toEqual(['CONFIRMADO', 'ag1']);
    });

    it('RECUSAR grava CANCELADO', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'AGENDADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CANCELADO' }] });
      await service.responder('u1', 'ag1', 'RECUSAR');
      expect(db.query.mock.calls[2][1]).toEqual(['CANCELADO', 'ag1']);
    });
  });

  // ---------- pendentes ----------
  describe('pendentes', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.pendentes('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista os pendentes do profissional', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1' }, { id: 'ag2' }] });
      const r = await service.pendentes('u1');
      expect(r).toHaveLength(2);
    });
  });

  // ---------- agendaDoProfissional ----------
  describe('agendaDoProfissional', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.agendaDoProfissional('u1')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('com data filtra pelo dia e marca origem Clinica/Autonomo', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'a', nome_clinica: 'Clinica X' }, { id: 'b', nome_clinica: null }] });
      const r = await service.agendaDoProfissional('u1', '2026-05-10');
      expect(r[0].origem).toBe('Clinica X');
      expect(r[1].origem).toBe('Autônomo');
    });

    it('sem data usa CURRENT_DATE', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [] });
      await service.agendaDoProfissional('u1');
      expect(db.query.mock.calls[1][0]).toContain('CURRENT_DATE');
    });
  });

  // ---------- realizar ----------
  describe('realizar', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.realizar('u1', 'ag1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o agendamento nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }).mockResolvedValueOnce({ rows: [] });
      await expect(service.realizar('u1', 'ag1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando a consulta ja esta fechada', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'REALIZADO', futura: false }] });
      await expect(service.realizar('u1', 'ag1')).rejects.toBeInstanceOf(ConflictException);
    });
    it('BadRequest quando a consulta e futura', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CONFIRMADO', futura: true }] });
      await expect(service.realizar('u1', 'ag1')).rejects.toBeInstanceOf(BadRequestException);
    });
    it('BadRequest quando nao ha valor definido (autonomo)', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', id_clinica: null, id_paciente: 'pac1', status: 'CONFIRMADO', futura: false }] })
        .mockResolvedValueOnce({ rows: [] }); // vinculo sem valor
      await expect(service.realizar('u1', 'ag1')).rejects.toBeInstanceOf(BadRequestException);
    });
    it('realiza (autonomo): transacao COMMIT grava pagamento', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', id_clinica: null, id_paciente: 'pac1', status: 'CONFIRMADO', futura: false }] })
        .mockResolvedValueOnce({ rows: [{ valor_consulta: '150.00' }] });
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'REALIZADO', valor: '150.00' }] }) // UPDATE
        .mockResolvedValueOnce({}) // INSERT pagamento
        .mockResolvedValueOnce({}); // COMMIT
      const r = await service.realizar('u1', 'ag1');
      expect(r.status).toBe('REALIZADO');
      expect(client.query).toHaveBeenCalledWith('BEGIN');
      expect(client.query).toHaveBeenCalledWith('COMMIT');
      expect(client.release).toHaveBeenCalled();
    });
    it('realiza (clinica): busca valor em paciente_clinica', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', id_clinica: 'cli1', id_paciente: 'pac1', status: 'AGENDADO', futura: false }] })
        .mockResolvedValueOnce({ rows: [{ valor_consulta: '200.00' }] });
      client.query
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'REALIZADO' }] })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({});
      await service.realizar('u1', 'ag1');
      expect(db.query.mock.calls[2][0]).toContain('paciente_clinica');
    });
    it('faz ROLLBACK quando a transacao falha', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', id_clinica: null, id_paciente: 'pac1', status: 'CONFIRMADO', futura: false }] })
        .mockResolvedValueOnce({ rows: [{ valor_consulta: '150.00' }] });
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockRejectedValueOnce(new Error('falha')); // UPDATE
      await expect(service.realizar('u1', 'ag1')).rejects.toThrow('falha');
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
      expect(client.release).toHaveBeenCalled();
    });
  });

  // ---------- faltar ----------
  describe('faltar', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.faltar('u1', 'ag1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o agendamento nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }).mockResolvedValueOnce({ rows: [] });
      await expect(service.faltar('u1', 'ag1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando a consulta ja esta fechada', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CANCELADO', futura: false }] });
      await expect(service.faltar('u1', 'ag1')).rejects.toBeInstanceOf(ConflictException);
    });
    it('BadRequest quando a consulta e futura', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CONFIRMADO', futura: true }] });
      await expect(service.faltar('u1', 'ag1')).rejects.toBeInstanceOf(BadRequestException);
    });
    it('BadRequest quando nao ha valor definido', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', id_clinica: null, id_paciente: 'pac1', status: 'CONFIRMADO', futura: false }] })
        .mockResolvedValueOnce({ rows: [] });
      await expect(service.faltar('u1', 'ag1')).rejects.toBeInstanceOf(BadRequestException);
    });
    it('marca FALTA com transacao', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', id_clinica: 'cli1', id_paciente: 'pac1', status: 'CONFIRMADO', futura: false }] })
        .mockResolvedValueOnce({ rows: [{ valor_consulta: '100.00' }] });
      client.query
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'FALTA' }] })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({});
      const r = await service.faltar('u1', 'ag1');
      expect(r.status).toBe('FALTA');
    });
    it('faz ROLLBACK quando a transacao falha', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', id_clinica: null, id_paciente: 'pac1', status: 'CONFIRMADO', futura: false }] })
        .mockResolvedValueOnce({ rows: [{ valor_consulta: '100.00' }] });
      client.query.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('boom'));
      await expect(service.faltar('u1', 'ag1')).rejects.toThrow('boom');
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  // ---------- cancelar ----------
  describe('cancelar', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.cancelar('u1', 'ag1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o agendamento nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }).mockResolvedValueOnce({ rows: [] });
      await expect(service.cancelar('u1', 'ag1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando a consulta nao pode ser cancelada', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'REALIZADO' }] });
      await expect(service.cancelar('u1', 'ag1')).rejects.toBeInstanceOf(ConflictException);
    });
    it('cancela quando ainda esta aberta', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'AGENDADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CANCELADO' }] });
      const r = await service.cancelar('u1', 'ag1');
      expect(r.status).toBe('CANCELADO');
    });
  });

  // ---------- reagendar ----------
  describe('reagendar', () => {
    const novo = { data: '2026-05-11', horaInicio: '11:00', horaFim: '12:00' };
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.reagendar('u1', 'ag1', novo)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando a consulta antiga nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }).mockResolvedValueOnce({ rows: [] });
      await expect(service.reagendar('u1', 'ag1', novo)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando a consulta nao pode ser reagendada', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'REALIZADO' }] });
      await expect(service.reagendar('u1', 'ag1', novo)).rejects.toBeInstanceOf(ConflictException);
    });
    it('BadRequest quando o novo horario nao existe', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CONFIRMADO' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '09:00', disponivel: true }]);
      await expect(service.reagendar('u1', 'ag1', novo)).rejects.toBeInstanceOf(BadRequestException);
    });
    it('Conflict quando o novo horario esta ocupado', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CONFIRMADO' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '11:00', disponivel: false }]);
      await expect(service.reagendar('u1', 'ag1', novo)).rejects.toBeInstanceOf(ConflictException);
    });
    it('reagenda criando a nova consulta', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', id_clinica: null, id_paciente: 'pac1', status: 'CONFIRMADO' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '11:00', disponivel: true }]);
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({}) // UPDATE antiga
        .mockResolvedValueOnce({ rows: [{ id: 'ag2', status: 'CONFIRMADO', reagendado_de: 'ag1' }] }) // INSERT
        .mockResolvedValueOnce({}); // COMMIT
      const r = await service.reagendar('u1', 'ag1', novo);
      expect(r.reagendado_de).toBe('ag1');
    });
    it('Conflict (23505) quando pegam o horario no meio', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', id_clinica: null, id_paciente: 'pac1', status: 'CONFIRMADO' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '11:00', disponivel: true }]);
      client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23505' });
      await expect(service.reagendar('u1', 'ag1', novo)).rejects.toBeInstanceOf(ConflictException);
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    });
    it('repassa erro desconhecido da transacao', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', id_clinica: null, id_paciente: 'pac1', status: 'CONFIRMADO' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '11:00', disponivel: true }]);
      client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValueOnce({ code: 'x' });
      await expect(service.reagendar('u1', 'ag1', novo)).rejects.toMatchObject({ code: 'x' });
    });
  });

  // ---------- meusHorarios ----------
  describe('meusHorarios', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.meusHorarios('u1', '2026-05-10')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('retorna os slots do dia sem ignorar', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '09:00', disponivel: false }]);
      const r = await service.meusHorarios('u1', '2026-05-10');
      expect(r[0].disponivel).toBe(false);
    });
    it('libera o slot da consulta sendo movida quando ignorar bate', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ hora_inicio: '09:00' }] });
      dispo.horariosDoDia.mockResolvedValue([
        { hora_inicio: '09:00', disponivel: false },
        { hora_inicio: '10:00', disponivel: true },
      ]);
      const r = await service.meusHorarios('u1', '2026-05-10', 'ag1');
      expect(r.find((s: any) => s.hora_inicio === '09:00').disponivel).toBe(true);
    });
    it('mantem os slots quando ignorar nao encontra a consulta', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '09:00', disponivel: false }]);
      const r = await service.meusHorarios('u1', '2026-05-10', 'ag1');
      expect(r[0].disponivel).toBe(false);
    });
  });

  // ---------- meusAgendamentos ----------
  describe('meusAgendamentos', () => {
    it('NotFound quando o paciente nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.meusAgendamentos('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('aba padrao lista proximos (ASC)', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', nome_clinica: null }] });
      const r = await service.meusAgendamentos('u1');
      expect(r[0].origem).toBe('Autônomo');
      expect(db.query.mock.calls[1][0]).toContain('ASC');
    });
    it('aba HISTORICO lista passados (DESC)', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', nome_clinica: 'Clinica X' }] });
      const r = await service.meusAgendamentos('u1', 'HISTORICO');
      expect(r[0].origem).toBe('Clinica X');
      expect(db.query.mock.calls[1][0]).toContain('DESC');
    });
  });

  // ---------- solicitarReagendamento ----------
  describe('solicitarReagendamento', () => {
    const novo = { data: '2026-05-11', horaInicio: '11:00', horaFim: '12:00' };
    it('NotFound quando o paciente nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitarReagendamento('u1', 'ag1', novo)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o agendamento nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'pac1' }] }).mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitarReagendamento('u1', 'ag1', novo)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando a consulta nao pode ser reagendada', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'REALIZADO' }] });
      await expect(service.solicitarReagendamento('u1', 'ag1', novo)).rejects.toBeInstanceOf(ConflictException);
    });
    it('cria a solicitacao de reagendamento', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CONFIRMADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', tipo: 'REAGENDAMENTO', status: 'PENDENTE' }] });
      const r = await service.solicitarReagendamento('u1', 'ag1', novo);
      expect(r.tipo).toBe('REAGENDAMENTO');
    });
    it('Conflict (23505) quando ja existe solicitacao pendente', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CONFIRMADO' }] })
        .mockRejectedValueOnce({ code: '23505' });
      await expect(service.solicitarReagendamento('u1', 'ag1', novo)).rejects.toBeInstanceOf(ConflictException);
    });
    it('repassa erro desconhecido', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'CONFIRMADO' }] })
        .mockRejectedValueOnce({ code: 'x' });
      await expect(service.solicitarReagendamento('u1', 'ag1', novo)).rejects.toMatchObject({ code: 'x' });
    });
  });

  // ---------- solicitarCancelamento ----------
  describe('solicitarCancelamento', () => {
    it('NotFound quando o paciente nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitarCancelamento('u1', 'ag1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o agendamento nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'pac1' }] }).mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitarCancelamento('u1', 'ag1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando a consulta nao pode ser cancelada', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'REALIZADO' }] });
      await expect(service.solicitarCancelamento('u1', 'ag1')).rejects.toBeInstanceOf(ConflictException);
    });
    it('cria a solicitacao de cancelamento', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'AGENDADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', tipo: 'CANCELAMENTO', status: 'PENDENTE' }] });
      const r = await service.solicitarCancelamento('u1', 'ag1');
      expect(r.tipo).toBe('CANCELAMENTO');
    });
    it('Conflict (23505) quando ja existe solicitacao pendente', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'AGENDADO' }] })
        .mockRejectedValueOnce({ code: '23505' });
      await expect(service.solicitarCancelamento('u1', 'ag1')).rejects.toBeInstanceOf(ConflictException);
    });
    it('repassa erro desconhecido', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'ag1', status: 'AGENDADO' }] })
        .mockRejectedValueOnce({ code: 'x' });
      await expect(service.solicitarCancelamento('u1', 'ag1')).rejects.toMatchObject({ code: 'x' });
    });
  });

  // ---------- solicitacoesConsulta ----------
  describe('solicitacoesConsulta', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitacoesConsulta('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista as solicitacoes pendentes do profissional', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1' }] });
      const r = await service.solicitacoesConsulta('u1');
      expect(r).toHaveLength(1);
    });
  });

  // ---------- responderSolicitacao ----------
  describe('responderSolicitacao', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.responderSolicitacao('u1', 's1', 'ACEITAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando a solicitacao nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }).mockResolvedValueOnce({ rows: [] });
      await expect(service.responderSolicitacao('u1', 's1', 'ACEITAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando a solicitacao ja foi respondida', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', status: 'ACEITA' }] });
      await expect(service.responderSolicitacao('u1', 's1', 'ACEITAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('RECUSAR marca a solicitacao como RECUSADA', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', tipo: 'CANCELAMENTO', status: 'PENDENTE', status_agendamento: 'AGENDADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', status: 'RECUSADA' }] });
      const r = await service.responderSolicitacao('u1', 's1', 'RECUSAR');
      expect(r.status).toBe('RECUSADA');
    });
    it('Conflict quando a consulta ja nao esta aberta ao aceitar', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', tipo: 'CANCELAMENTO', status: 'PENDENTE', status_agendamento: 'REALIZADO' }] });
      await expect(service.responderSolicitacao('u1', 's1', 'ACEITAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('ACEITAR cancelamento: transacao cancela a consulta', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', tipo: 'CANCELAMENTO', status: 'PENDENTE', status_agendamento: 'AGENDADO', id_agendamento: 'ag1' }] });
      client.query.mockResolvedValue({});
      const r = await service.responderSolicitacao('u1', 's1', 'ACEITAR');
      expect(r).toEqual({ mensagem: 'Cancelamento aceito' });
      expect(client.query).toHaveBeenCalledWith('COMMIT');
    });
    it('ACEITAR cancelamento: ROLLBACK em falha', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', tipo: 'CANCELAMENTO', status: 'PENDENTE', status_agendamento: 'AGENDADO', id_agendamento: 'ag1' }] });
      client.query.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('x'));
      await expect(service.responderSolicitacao('u1', 's1', 'ACEITAR')).rejects.toThrow('x');
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    });
    it('ACEITAR reagendamento: Conflict quando o horario nao esta mais disponivel', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', tipo: 'REAGENDAMENTO', status: 'PENDENTE', status_agendamento: 'CONFIRMADO', id_agendamento: 'ag1', nova_data: '2026-05-11', nova_hora_inicio: '11:00', nova_hora_fim: '12:00', id_clinica: null, id_paciente: 'pac1' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '11:00', disponivel: false }]);
      await expect(service.responderSolicitacao('u1', 's1', 'ACEITAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('ACEITAR reagendamento: cria a nova consulta e aceita', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', tipo: 'REAGENDAMENTO', status: 'PENDENTE', status_agendamento: 'CONFIRMADO', id_agendamento: 'ag1', nova_data: '2026-05-11', nova_hora_inicio: '11:00', nova_hora_fim: '12:00', id_clinica: null, id_paciente: 'pac1' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '11:00', disponivel: true }]);
      client.query.mockResolvedValue({});
      const r = await service.responderSolicitacao('u1', 's1', 'ACEITAR');
      expect(r).toEqual({ mensagem: 'Reagendamento aceito' });
      expect(client.query).toHaveBeenCalledWith('COMMIT');
    });
    it('ACEITAR reagendamento: Conflict (23505) e ROLLBACK quando ocupam o horario', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', tipo: 'REAGENDAMENTO', status: 'PENDENTE', status_agendamento: 'CONFIRMADO', id_agendamento: 'ag1', nova_data: '2026-05-11', nova_hora_inicio: '11:00', nova_hora_fim: '12:00', id_clinica: null, id_paciente: 'pac1' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '11:00', disponivel: true }]);
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({}) // UPDATE antiga
        .mockRejectedValueOnce({ code: '23505' }); // INSERT
      await expect(service.responderSolicitacao('u1', 's1', 'ACEITAR')).rejects.toBeInstanceOf(ConflictException);
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    });
    it('ACEITAR reagendamento: repassa erro desconhecido da transacao', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 's1', tipo: 'REAGENDAMENTO', status: 'PENDENTE', status_agendamento: 'CONFIRMADO', id_agendamento: 'ag1', nova_data: '2026-05-11', nova_hora_inicio: '11:00', nova_hora_fim: '12:00', id_clinica: null, id_paciente: 'pac1' }] });
      dispo.horariosDoDia.mockResolvedValue([{ hora_inicio: '11:00', disponivel: true }]);
      client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValueOnce({ code: 'zzz' });
      await expect(service.responderSolicitacao('u1', 's1', 'ACEITAR')).rejects.toMatchObject({ code: 'zzz' });
    });
  });
});
