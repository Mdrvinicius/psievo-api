import { NotFoundException, BadRequestException } from '@nestjs/common';
import { DisponibilidadeService } from './disponibilidade.service';

// mock simples do DatabaseService: a gente controla o que cada query() devolve
function makeDb() {
  return { query: jest.fn(), getClient: jest.fn() };
}

describe('DisponibilidadeService', () => {
  let service: DisponibilidadeService;
  let db: ReturnType<typeof makeDb>;

  beforeEach(() => {
    db = makeDb();
    service = new DisponibilidadeService(db as any);
  });

  // ---- funcoes puras (conversao de horario) ----
  describe('horaParaMinutos', () => {
    it.each([
      ['00:00', 0],
      ['08:00', 480],
      ['08:30', 510],
      ['12:00', 720],
      ['18:45', 1125],
      ['23:59', 1439],
    ])('converte %s em %i minutos', (hora, esperado) => {
      expect((service as any).horaParaMinutos(hora)).toBe(esperado);
    });
  });

  describe('minutosParaHora', () => {
    it.each([
      [0, '00:00'],
      [480, '08:00'],
      [510, '08:30'],
      [720, '12:00'],
      [1125, '18:45'],
      [1439, '23:59'],
    ])('converte %i minutos em %s', (min, esperado) => {
      expect((service as any).minutosParaHora(min)).toBe(esperado);
    });

    it('horaParaMinutos e minutosParaHora sao inversas', () => {
      for (const hora of ['07:15', '09:50', '13:05', '20:20']) {
        const ida = (service as any).horaParaMinutos(hora);
        expect((service as any).minutosParaHora(ida)).toBe(hora);
      }
    });
  });

  // ---- datas (sem fuso, pra nao "voltar um dia") ----
  describe('somarDias', () => {
    it.each([
      ['2026-12-07', 0, '2026-12-07'],
      ['2026-12-07', 1, '2026-12-08'],
      ['2026-12-07', 6, '2026-12-13'],
      ['2026-12-31', 1, '2027-01-01'], // vira o ano
      ['2026-02-28', 1, '2026-03-01'], // fim de fevereiro
      ['2026-01-01', 31, '2026-02-01'],
    ])('%s + %i dias = %s', (data, dias, esperado) => {
      expect((service as any).somarDias(data, dias)).toBe(esperado);
    });
  });

  describe('diaSemanaDe', () => {
    it.each([
      ['2026-12-07', 'SEG'],
      ['2026-12-08', 'TER'],
      ['2026-12-09', 'QUA'],
      ['2026-12-10', 'QUI'],
      ['2026-12-11', 'SEX'],
      ['2026-12-12', 'SAB'],
      ['2026-12-13', 'DOM'],
    ])('%s cai em %s', (data, esperado) => {
      expect((service as any).diaSemanaDe(data)).toBe(esperado);
    });
  });

  // ---- geracao dos blocos do dia ----
  describe('gerarBlocosDoDia', () => {
    it('gera slots de 50min com passo de 60min (50+10)', () => {
      const regra = {
        hora_inicio: '08:00',
        hora_fim: '11:00',
        duracao_sessao: 50,
        intervalo: 10,
        almoco_inicio: null,
        almoco_fim: null,
      };
      const blocos = (service as any).gerarBlocosDoDia(regra);
      expect(blocos.map((b: any) => b.hora_inicio)).toEqual(['08:00', '09:00', '10:00']);
      expect(blocos.every((b: any) => b.estado === 'DISPONIVEL')).toBe(true);
    });

    it('marca como FECHADO os blocos que caem no almoco', () => {
      const regra = {
        hora_inicio: '08:00',
        hora_fim: '14:00',
        duracao_sessao: 50,
        intervalo: 10,
        almoco_inicio: '12:00',
        almoco_fim: '13:00',
      };
      const blocos = (service as any).gerarBlocosDoDia(regra);
      const slot12 = blocos.find((b: any) => b.hora_inicio === '12:00');
      expect(slot12.estado).toBe('FECHADO');
      const slot08 = blocos.find((b: any) => b.hora_inicio === '08:00');
      expect(slot08.estado).toBe('DISPONIVEL');
    });

    it('nao gera bloco que estoura o fim do expediente', () => {
      const regra = {
        hora_inicio: '08:00',
        hora_fim: '08:40',
        duracao_sessao: 50,
        intervalo: 10,
        almoco_inicio: null,
        almoco_fim: null,
      };
      // 50min nao cabe em 40min -> nenhum bloco
      expect((service as any).gerarBlocosDoDia(regra)).toEqual([]);
    });
  });

  // ---- salvar: validacoes de negocio ----
  describe('salvar', () => {
    const baseDados: any = {
      dias: ['SEG'],
      horaInicio: '08:00',
      horaFim: '12:00',
      duracaoSessao: 50,
      intervalo: 10,
      repeteSemanalmente: true,
    };

    it('lanca NotFound se o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.salvar('u1', { ...baseDados })).rejects.toThrow(NotFoundException);
    });

    it('lanca BadRequest se fim <= inicio', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'p1' }] });
      await expect(
        service.salvar('u1', { ...baseDados, horaInicio: '12:00', horaFim: '08:00' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lanca BadRequest se o almoco termina antes de comecar', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'p1' }] });
      await expect(
        service.salvar('u1', { ...baseDados, almocoInicio: '13:00', almocoFim: '12:00' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lanca BadRequest se o almoco cai fora do expediente', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'p1' }] });
      await expect(
        service.salvar('u1', { ...baseDados, almocoInicio: '07:00', almocoFim: '07:30' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('salva e retorna os dias quando tudo e valido', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'p1' }] }) // busca profissional
        .mockResolvedValueOnce({ rows: [] }); // upsert do dia
      const r = await service.salvar('u1', { ...baseDados });
      expect(r).toEqual({ mensagem: 'Disponibilidade salva', dias: ['SEG'] });
    });
  });

  // ---- listar ----
  describe('listar', () => {
    it('lanca NotFound se o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.listar('u1')).rejects.toThrow(NotFoundException);
    });

    it('devolve as regras do profissional', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'p1' }] })
        .mockResolvedValueOnce({ rows: [{ dia_semana: 'SEG' }] });
      await expect(service.listar('u1')).resolves.toEqual([{ dia_semana: 'SEG' }]);
    });
  });

  // ---- horariosDoDia: marca ocupado ----
  describe('horariosDoDia', () => {
    const regra = {
      hora_inicio: '08:00',
      hora_fim: '11:00',
      duracao_sessao: 50,
      intervalo: 10,
      almoco_inicio: null,
      almoco_fim: null,
    };

    it('retorna [] quando nao ha expediente no dia', async () => {
      db.query.mockResolvedValueOnce({ rows: [] }); // sem regra
      await expect(service.horariosDoDia('p1', '2026-12-07')).resolves.toEqual([]);
    });

    it('marca como indisponivel o slot ja agendado', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [regra] }) // regra do dia
        .mockResolvedValueOnce({ rows: [{ hora_inicio: '09:00' }] }) // agendados
        .mockResolvedValueOnce({ rows: [] }); // bloqueios
      const slots = await service.horariosDoDia('p1', '2026-12-07');
      const s9 = slots.find((s) => s.hora_inicio === '09:00');
      const s8 = slots.find((s) => s.hora_inicio === '08:00');
      expect(s9.disponivel).toBe(false);
      expect(s8.disponivel).toBe(true);
    });

    it('marca como indisponivel o slot bloqueado manualmente', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [regra] })
        .mockResolvedValueOnce({ rows: [] }) // agendados
        .mockResolvedValueOnce({ rows: [{ hora_inicio: '10:00' }] }); // bloqueios
      const slots = await service.horariosDoDia('p1', '2026-12-07');
      expect(slots.find((s) => s.hora_inicio === '10:00').disponivel).toBe(false);
    });
  });
});
