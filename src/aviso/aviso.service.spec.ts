import { NotFoundException } from '@nestjs/common';
import { AvisoService } from './aviso.service';

describe('AvisoService', () => {
  let db: { query: jest.Mock };
  let service: AvisoService;
  const prof = { rows: [{ id: 'prof1' }] };
  const admin = { rows: [{ id_clinica: 'cli1' }] };

  beforeEach(() => {
    db = { query: jest.fn() };
    service = new AvisoService(db as any);
  });

  describe('fluxo do profissional', () => {
    it('NotFound quando o usuario nao e profissional', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.listarAvisos('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('listarAvisos devolve os avisos do profissional', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'av1' }] });
      expect(await service.listarAvisos('u1')).toHaveLength(1);
    });
    it('criarAviso insere e devolve o aviso', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'av1', titulo: 't' }] });
      const r = await service.criarAviso('u1', { titulo: 't', conteudo: 'c' });
      expect(r.id).toBe('av1');
    });
    it('editarAviso edita quando existe', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'av1', titulo: 'novo' }] });
      const r = await service.editarAviso('u1', 'av1', { titulo: 'novo', conteudo: 'c' });
      expect(r.titulo).toBe('novo');
    });
    it('editarAviso NotFound quando o aviso nao e do profissional', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.editarAviso('u1', 'av1', { titulo: 'x', conteudo: 'y' })).rejects.toBeInstanceOf(NotFoundException);
    });
    it('removerAviso remove quando existe', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'av1' }] });
      expect((await service.removerAviso('u1', 'av1')).mensagem).toBe('Aviso removido');
    });
    it('removerAviso NotFound quando nao existe', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.removerAviso('u1', 'av1')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('avisosDoPaciente', () => {
    it('NotFound quando o paciente nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.avisosDoPaciente('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista avisos de profissionais e clinicas do paciente', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'pac1' }] }).mockResolvedValueOnce({ rows: [{ id: 'av1' }] });
      const r = await service.avisosDoPaciente('u1');
      expect(r).toHaveLength(1);
      expect(db.query.mock.calls[1][1]).toEqual(['pac1']);
    });
    it('filtra por profissional quando informado', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'pac1' }] }).mockResolvedValueOnce({ rows: [] });
      await service.avisosDoPaciente('u1', 'prof9');
      expect(db.query.mock.calls[1][1]).toEqual(['pac1', 'prof9']);
    });
  });

  describe('fluxo da clinica', () => {
    it('NotFound quando o usuario nao e admin de clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.listarAvisosClinica('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('listarAvisosClinica devolve os avisos da clinica', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'av1' }] });
      expect(await service.listarAvisosClinica('u1')).toHaveLength(1);
    });
    it('criarAvisoClinica insere e devolve', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'av1' }] });
      expect((await service.criarAvisoClinica('u1', { titulo: 't', conteudo: 'c' })).id).toBe('av1');
    });
    it('editarAvisoClinica edita quando existe', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'av1', titulo: 'novo' }] });
      expect((await service.editarAvisoClinica('u1', 'av1', { titulo: 'novo', conteudo: 'c' })).titulo).toBe('novo');
    });
    it('editarAvisoClinica NotFound quando nao existe', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.editarAvisoClinica('u1', 'av1', { titulo: 'x', conteudo: 'y' })).rejects.toBeInstanceOf(NotFoundException);
    });
    it('removerAvisoClinica remove quando existe', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'av1' }] });
      expect((await service.removerAvisoClinica('u1', 'av1')).mensagem).toBe('Aviso removido');
    });
    it('removerAvisoClinica NotFound quando nao existe', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.removerAvisoClinica('u1', 'av1')).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
