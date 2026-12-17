import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { ProntuarioService } from './prontuario.service';

describe('ProntuarioService', () => {
  let db: { query: jest.Mock };
  let service: ProntuarioService;
  const prof = { rows: [{ id: 'prof1' }] };
  const rel = { rows: [{ '?column?': 1 }] };

  beforeEach(() => {
    db = { query: jest.fn() };
    service = new ProntuarioService(db as any);
  });

  describe('listarProntuarios', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.listarProntuarios('u1', {})).rejects.toBeInstanceOf(NotFoundException);
    });
    it('com busca monta o filtro por nome/codigo', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await service.listarProntuarios('u1', { busca: 'joao' });
      expect(db.query.mock.calls[1][1]).toEqual(['prof1', '%joao%', 'joao']);
    });
    it('aba DESVINCULADOS filtra prontuario sem relacao ativa', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await service.listarProntuarios('u1', { status: 'DESVINCULADOS' });
      expect(db.query.mock.calls[1][0]).toContain('NOT');
    });
    it('aba padrao (ativos) lista relacao ativa', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id_paciente: 'p1' }] });
      const r = await service.listarProntuarios('u1', {});
      expect(r).toHaveLength(1);
    });
  });

  describe('abrirProntuario', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.abrirProntuario('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando nao ha relacao com o paciente', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.abrirProntuario('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('abre (ou cria) o prontuario e devolve paciente + evolucoes', async () => {
      db.query
        .mockResolvedValueOnce(prof) // profissional
        .mockResolvedValueOnce(rel) // relacao
        .mockResolvedValueOnce({ rows: [] }) // INSERT prontuario
        .mockResolvedValueOnce({ rows: [{ id: 'pr1' }] }) // SELECT prontuario
        .mockResolvedValueOnce({ rows: [{ id: 'pac1', nome: 'Pac' }] }) // paciente
        .mockResolvedValueOnce({ rows: [{ id: 'e1', conteudo: 'x' }] }); // evolucoes
      const r = await service.abrirProntuario('u1', 'pac1');
      expect(r.id_prontuario).toBe('pr1');
      expect(r.evolucoes).toHaveLength(1);
    });
  });

  describe('atendimentosSemEvolucao', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.atendimentosSemEvolucao('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista consultas realizadas sem evolucao', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'a1' }] });
      const r = await service.atendimentosSemEvolucao('u1', 'pac1');
      expect(r).toHaveLength(1);
    });
  });

  describe('criarEvolucao', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.criarEvolucao('u1', 'pac1', { conteudo: 'x' })).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando nao ha relacao com o paciente', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.criarEvolucao('u1', 'pac1', { conteudo: 'x' })).rejects.toBeInstanceOf(NotFoundException);
    });
    it('cria a evolucao sem atendimento vinculado', async () => {
      db.query
        .mockResolvedValueOnce(prof)
        .mockResolvedValueOnce(rel)
        .mockResolvedValueOnce({ rows: [] }) // INSERT prontuario
        .mockResolvedValueOnce({ rows: [{ id: 'pr1' }] }) // SELECT prontuario
        .mockResolvedValueOnce({ rows: [{ id: 'e1', conteudo: 'x' }] }); // INSERT evolucao
      const r = await service.criarEvolucao('u1', 'pac1', { conteudo: 'x' });
      expect(r.id).toBe('e1');
    });
    it('BadRequest quando o atendimento informado nao e valido', async () => {
      db.query
        .mockResolvedValueOnce(prof)
        .mockResolvedValueOnce(rel)
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ id: 'pr1' }] })
        .mockResolvedValueOnce({ rows: [] }); // consulta invalida
      await expect(service.criarEvolucao('u1', 'pac1', { conteudo: 'x', idAgendamento: 'ag1' })).rejects.toBeInstanceOf(BadRequestException);
    });
    it('cria a evolucao com atendimento valido', async () => {
      db.query
        .mockResolvedValueOnce(prof)
        .mockResolvedValueOnce(rel)
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ id: 'pr1' }] })
        .mockResolvedValueOnce({ rows: [{ '?column?': 1 }] }) // consulta valida
        .mockResolvedValueOnce({ rows: [{ id: 'e1' }] }); // INSERT evolucao
      const r = await service.criarEvolucao('u1', 'pac1', { conteudo: 'x', idAgendamento: 'ag1' });
      expect(r.id).toBe('e1');
    });
    it('Conflict (23505) quando o atendimento ja tem evolucao', async () => {
      db.query
        .mockResolvedValueOnce(prof)
        .mockResolvedValueOnce(rel)
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ id: 'pr1' }] })
        .mockRejectedValueOnce({ code: '23505' });
      await expect(service.criarEvolucao('u1', 'pac1', { conteudo: 'x' })).rejects.toBeInstanceOf(ConflictException);
    });
    it('repassa erro desconhecido', async () => {
      db.query
        .mockResolvedValueOnce(prof)
        .mockResolvedValueOnce(rel)
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ id: 'pr1' }] })
        .mockRejectedValueOnce({ code: 'x' });
      await expect(service.criarEvolucao('u1', 'pac1', { conteudo: 'x' })).rejects.toMatchObject({ code: 'x' });
    });
  });

  describe('editarEvolucao', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.editarEvolucao('u1', 'e1', 'novo')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando a evolucao nao e do profissional', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.editarEvolucao('u1', 'e1', 'novo')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('edita a evolucao', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'e1', conteudo: 'novo' }] });
      const r = await service.editarEvolucao('u1', 'e1', 'novo');
      expect(r.conteudo).toBe('novo');
    });
  });
});
