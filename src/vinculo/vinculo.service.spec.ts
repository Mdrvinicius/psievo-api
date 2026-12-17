import { NotFoundException, ConflictException } from '@nestjs/common';
import { VinculoService } from './vinculo.service';

describe('VinculoService', () => {
  let db: { query: jest.Mock };
  let service: VinculoService;
  const pac = { rows: [{ id: 'pac1' }] };
  const prof = { rows: [{ id: 'prof1' }] };
  const admin = { rows: [{ id_clinica: 'cli1' }] };

  beforeEach(() => {
    db = { query: jest.fn() };
    service = new VinculoService(db as any);
  });

  describe('solicitar', () => {
    it('NotFound quando o paciente nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitar('u1', 'prof1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce(pac).mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitar('u1', 'prof1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando ja existe SOLICITADO/ATIVO', async () => {
      db.query.mockResolvedValueOnce(pac).mockResolvedValueOnce({ rows: [{ id: 'pr1' }] }).mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'ATIVO' }] });
      await expect(service.solicitar('u1', 'prof1')).rejects.toBeInstanceOf(ConflictException);
    });
    it('reaproveita linha RECUSADO/ENCERRADO', async () => {
      db.query
        .mockResolvedValueOnce(pac)
        .mockResolvedValueOnce({ rows: [{ id: 'pr1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'ENCERRADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'SOLICITADO' }] });
      const r = await service.solicitar('u1', 'prof1');
      expect(r.status).toBe('SOLICITADO');
    });
    it('cria novo vinculo', async () => {
      db.query
        .mockResolvedValueOnce(pac)
        .mockResolvedValueOnce({ rows: [{ id: 'pr1' }] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ id: 'v2', status: 'SOLICITADO' }] });
      const r = await service.solicitar('u1', 'prof1');
      expect(r.id).toBe('v2');
    });
  });

  describe('listarSolicitacoes', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.listarSolicitacoes('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista as solicitacoes pendentes', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'v1' }] });
      expect(await service.listarSolicitacoes('u1')).toHaveLength(1);
    });
  });

  describe('responder', () => {
    it('NotFound sem profissional', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.responder('u1', 'v1', 'ACEITAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o vinculo nao existe', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.responder('u1', 'v1', 'ACEITAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando ja respondido', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'ATIVO' }] });
      await expect(service.responder('u1', 'v1', 'ACEITAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('ACEITAR grava ATIVO / RECUSAR grava RECUSADO', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'SOLICITADO' }] }).mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'ATIVO' }] });
      await service.responder('u1', 'v1', 'ACEITAR');
      expect(db.query.mock.calls[2][1]).toEqual(['ATIVO', 'v1']);
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'SOLICITADO' }] }).mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'RECUSADO' }] });
      await service.responder('u1', 'v1', 'RECUSAR');
      expect(db.query.mock.calls[5][1]).toEqual(['RECUSADO', 'v1']);
    });
  });

  describe('solicitarClinica', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitarClinica('u1', 'prof1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitarClinica('u1', 'prof1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando ja existe SOLICITADO/ATIVO', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'pr1' }] }).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'SOLICITADO' }] });
      await expect(service.solicitarClinica('u1', 'prof1')).rejects.toBeInstanceOf(ConflictException);
    });
    it('reaproveita linha RECUSADO/ENCERRADO', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'pr1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'RECUSADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'SOLICITADO' }] });
      const r = await service.solicitarClinica('u1', 'prof1');
      expect(r.status).toBe('SOLICITADO');
    });
    it('cria novo vinculo', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'pr1' }] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ id: 'pc2', status: 'SOLICITADO' }] });
      const r = await service.solicitarClinica('u1', 'prof1');
      expect(r.id).toBe('pc2');
    });
  });

  describe('listarSolicitacoesClinica', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.listarSolicitacoesClinica('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista as solicitacoes de clinicas', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pc1' }] });
      expect(await service.listarSolicitacoesClinica('u1')).toHaveLength(1);
    });
  });

  describe('responderClinica', () => {
    it('NotFound sem profissional', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.responderClinica('u1', 'pc1', 'ACEITAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o vinculo nao existe', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.responderClinica('u1', 'pc1', 'ACEITAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando ja respondido', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'ATIVO' }] });
      await expect(service.responderClinica('u1', 'pc1', 'ACEITAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('ACEITAR grava ATIVO', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'SOLICITADO' }] }).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'ATIVO' }] });
      await service.responderClinica('u1', 'pc1', 'ACEITAR');
      expect(db.query.mock.calls[2][1]).toEqual(['ATIVO', 'pc1']);
    });
    it('RECUSAR grava RECUSADO', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'SOLICITADO' }] }).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'RECUSADO' }] });
      await service.responderClinica('u1', 'pc1', 'RECUSAR');
      expect(db.query.mock.calls[2][1]).toEqual(['RECUSADO', 'pc1']);
    });
  });

  describe('meusProfissionais', () => {
    it('NotFound quando o paciente nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.meusProfissionais('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista por vinculo direto e por clinica (UNION)', async () => {
      db.query.mockResolvedValueOnce(pac).mockResolvedValueOnce({ rows: [{ id_profissional: 'p1' }, { id_profissional: 'p2' }] });
      expect(await service.meusProfissionais('u1')).toHaveLength(2);
    });
  });

  describe('meusProfissionaisClinica', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.meusProfissionaisClinica('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista os profissionais da clinica', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id_profissional: 'p1' }] });
      expect(await service.meusProfissionaisClinica('u1')).toHaveLength(1);
    });
  });

  describe('inativarOuReativar', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.inativarOuReativar('u1', 'pc1', 'INATIVAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o vinculo nao existe', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.inativarOuReativar('u1', 'pc1', 'INATIVAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('INATIVAR: Conflict se nao estiver ATIVO', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'INATIVO' }] });
      await expect(service.inativarOuReativar('u1', 'pc1', 'INATIVAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('REATIVAR: Conflict se nao estiver INATIVO', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'ATIVO' }] });
      await expect(service.inativarOuReativar('u1', 'pc1', 'REATIVAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('INATIVAR: marca INATIVO', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'ATIVO' }] }).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'INATIVO' }] });
      const r = await service.inativarOuReativar('u1', 'pc1', 'INATIVAR');
      expect(r.status).toBe('INATIVO');
    });
    it('REATIVAR: marca ATIVO', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'INATIVO' }] }).mockResolvedValueOnce({ rows: [{ id: 'pc1', status: 'ATIVO' }] });
      const r = await service.inativarOuReativar('u1', 'pc1', 'REATIVAR');
      expect(r.status).toBe('ATIVO');
    });
  });
});
