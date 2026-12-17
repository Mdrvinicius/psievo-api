import { NotFoundException, BadRequestException } from '@nestjs/common';
import { DisponibilidadeService } from './disponibilidade.service';

describe('DisponibilidadeService - grade e editarSlot', () => {
  let db: { query: jest.Mock; getClient: jest.Mock };
  let client: { query: jest.Mock; release: jest.Mock };
  let service: DisponibilidadeService;
  const SEGUNDA = '2026-05-04'; // segunda-feira

  beforeEach(() => {
    client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
    db = { query: jest.fn(), getClient: jest.fn().mockResolvedValue(client) };
    service = new DisponibilidadeService(db as any);
  });

  describe('gradeSemana', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.gradeSemana('u1', SEGUNDA)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('monta a semana marcando AGENDADO, FECHADO (bloqueio) e DISPONIVEL', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }) // profissional
        .mockResolvedValueOnce({ rows: [{ dia_semana: 'SEG', hora_inicio: '09:00', hora_fim: '12:00', duracao_sessao: 60, intervalo: 0, almoco_inicio: null, almoco_fim: null }] }) // regras
        .mockResolvedValueOnce({ rows: [{ id: 'a1', data: SEGUNDA, hora_inicio: '09:00', status: 'CONFIRMADO', nome_paciente: 'Joao' }] }) // agendamentos
        .mockResolvedValueOnce({ rows: [{ data: SEGUNDA, hora_inicio: '10:00' }] }); // bloqueios
      const r = await service.gradeSemana('u1', SEGUNDA);
      expect(r.inicio).toBe(SEGUNDA);
      expect(r.dias).toHaveLength(7);
      const segunda = r.dias.find((d: any) => d.data === SEGUNDA);
      expect(segunda.blocos).toHaveLength(3);
      expect(segunda.blocos[0].estado).toBe('AGENDADO');
      expect(segunda.blocos[0].paciente).toBe('Joao');
      expect(segunda.blocos[1].estado).toBe('FECHADO');
      expect(segunda.blocos[2].estado).toBe('DISPONIVEL');
      // dias sem regra ficam sem blocos
      const terca = r.dias.find((d: any) => d.data === '2026-05-05');
      expect(terca.blocos).toEqual([]);
    });
  });

  describe('gradeSemanaClinica', () => {
    it('aplica a privacidade: nome so para consultas da clinica que esta vendo', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ dia_semana: 'SEG', hora_inicio: '09:00', hora_fim: '12:00', duracao_sessao: 60, intervalo: 0, almoco_inicio: null, almoco_fim: null }] }) // regras
        .mockResolvedValueOnce({ rows: [
          { id: 'a1', data: SEGUNDA, hora_inicio: '09:00', status: 'CONFIRMADO', id_clinica: 'cli1', nome_paciente: 'Joao' },
          { id: 'a2', data: SEGUNDA, hora_inicio: '10:00', status: 'AGENDADO', id_clinica: 'outra', nome_paciente: 'Maria' },
        ] }) // agendamentos
        .mockResolvedValueOnce({ rows: [] }); // bloqueios
      const r = await service.gradeSemanaClinica('prof1', SEGUNDA, 'cli1');
      const segunda = r.dias.find((d: any) => d.data === SEGUNDA);
      expect(segunda.blocos[0].paciente).toBe('Joao'); // da minha clinica
      expect(segunda.blocos[1].paciente).toBeNull(); // de outra clinica -> oculto
      expect(segunda.blocos[2].estado).toBe('DISPONIVEL');
    });

    it('marca FECHADO quando ha bloqueio manual e vazio quando nao ha regra', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ dia_semana: 'SEG', hora_inicio: '09:00', hora_fim: '10:00', duracao_sessao: 60, intervalo: 0, almoco_inicio: null, almoco_fim: null }] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ data: SEGUNDA, hora_inicio: '09:00' }] });
      const r = await service.gradeSemanaClinica('prof1', SEGUNDA, 'cli1');
      const segunda = r.dias.find((d: any) => d.data === SEGUNDA);
      expect(segunda.blocos[0].estado).toBe('FECHADO');
      const domingo = r.dias.find((d: any) => d.data === '2026-05-10');
      expect(domingo.blocos).toEqual([]);
    });
  });

  describe('editarSlot', () => {
    const regraSeg = { rows: [{ dia_semana: 'SEG', hora_inicio: '09:00', hora_fim: '10:00', duracao_sessao: 60, intervalo: 0, almoco_inicio: null, almoco_fim: null }] };

    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.editarSlot('u1', { data: SEGUNDA, horaInicio: '09:00', horaFim: '10:00', acao: 'FECHAR' })).rejects.toBeInstanceOf(NotFoundException);
    });

    it('BadRequest quando nao ha expediente nesse dia', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }).mockResolvedValueOnce({ rows: [] });
      await expect(service.editarSlot('u1', { data: SEGUNDA, horaInicio: '09:00', horaFim: '10:00', acao: 'FECHAR' })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('BadRequest quando o horario nao existe na grade do dia', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }).mockResolvedValueOnce(regraSeg);
      await expect(service.editarSlot('u1', { data: SEGUNDA, horaInicio: '15:00', horaFim: '16:00', acao: 'FECHAR' })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('FECHAR: cancela agendamento ativo e cria o bloqueio', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }).mockResolvedValueOnce(regraSeg);
      const r = await service.editarSlot('u1', { data: SEGUNDA, horaInicio: '09:00', horaFim: '10:00', acao: 'FECHAR' });
      expect(r.estado).toBe('FECHADO');
      expect(client.query).toHaveBeenCalledWith('BEGIN');
      expect(client.query).toHaveBeenCalledWith('COMMIT');
      expect(client.query.mock.calls.some((c) => String(c[0]).includes('INSERT INTO bloqueio_horario'))).toBe(true);
    });

    it('LIBERAR: remove o bloqueio', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }).mockResolvedValueOnce(regraSeg);
      const r = await service.editarSlot('u1', { data: SEGUNDA, horaInicio: '09:00', horaFim: '10:00', acao: 'LIBERAR' });
      expect(r.estado).toBe('DISPONIVEL');
      expect(client.query.mock.calls.some((c) => String(c[0]).includes('DELETE FROM bloqueio_horario'))).toBe(true);
    });

    it('faz ROLLBACK quando a transacao falha', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'prof1' }] }).mockResolvedValueOnce(regraSeg);
      client.query.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('boom'));
      await expect(service.editarSlot('u1', { data: SEGUNDA, horaInicio: '09:00', horaFim: '10:00', acao: 'FECHAR' })).rejects.toThrow('boom');
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
      expect(client.release).toHaveBeenCalled();
    });
  });
});
