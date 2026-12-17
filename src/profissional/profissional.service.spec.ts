import { NotFoundException, ConflictException } from '@nestjs/common';
import { ProfissionalService } from './profissional.service';

describe('ProfissionalService', () => {
  let db: { query: jest.Mock; getClient: jest.Mock };
  let client: { query: jest.Mock; release: jest.Mock };
  let service: ProfissionalService;
  const prof = { rows: [{ id: 'prof1' }] };

  beforeEach(() => {
    client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
    db = { query: jest.fn(), getClient: jest.fn().mockResolvedValue(client) };
    service = new ProfissionalService(db as any);
  });

  describe('buscar', () => {
    it('sem nome e sem codigo retorna lista vazia', async () => {
      expect(await service.buscar({} as any)).toEqual([]);
      expect(db.query).not.toHaveBeenCalled();
    });
    it('busca por codigo', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await service.buscar({ codigo: '1' } as any);
      expect(db.query.mock.calls[0][0]).toContain('codigo = $1');
    });
    it('busca por nome e profissao', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await service.buscar({ nome: 'ana', profissao: 'PSICOLOGO' } as any);
      expect(db.query.mock.calls[0][1]).toEqual(['%ana%', 'PSICOLOGO']);
    });
  });

  describe('pacientesDoProfissional', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.pacientesDoProfissional('u1', {})).rejects.toBeInstanceOf(NotFoundException);
    });
    it('com busca ignora status', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await service.pacientesDoProfissional('u1', { busca: 'joao' });
      expect(db.query.mock.calls[1][1]).toEqual(['prof1', '%joao%', 'joao']);
    });
    it('sem busca usa ATIVO por padrao', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await service.pacientesDoProfissional('u1', {});
      expect(db.query.mock.calls[1][1]).toEqual(['prof1', 'ATIVO']);
    });
    it('sem busca com status ENCERRADO', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await service.pacientesDoProfissional('u1', { status: 'ENCERRADO' });
      expect(db.query.mock.calls[1][1]).toEqual(['prof1', 'ENCERRADO']);
    });
  });

  describe('detalhePacienteProfissional', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.detalhePacienteProfissional('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o paciente nao tem vinculo', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.detalhePacienteProfissional('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('devolve o paciente', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pac1', nome: 'Pac' }] });
      const r = await service.detalhePacienteProfissional('u1', 'pac1');
      expect(r.id).toBe('pac1');
    });
  });

  describe('resumoPacienteProfissional', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.resumoPacienteProfissional('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('monta o resumo com proxima consulta', async () => {
      db.query
        .mockResolvedValueOnce(prof)
        .mockResolvedValueOnce({ rows: [{ data: '2026-05-10', hora_inicio: '09:00' }] })
        .mockResolvedValueOnce({ rows: [{ total: 3 }] })
        .mockResolvedValueOnce({ rows: [{ pendente: '150.00' }] });
      const r = await service.resumoPacienteProfissional('u1', 'pac1');
      expect(r.consultas_realizadas).toBe(3);
      expect(r.pagamento_pendente).toBe('150.00');
      expect(r.proxima_consulta).not.toBeNull();
    });
    it('proxima_consulta null quando nao ha futura', async () => {
      db.query
        .mockResolvedValueOnce(prof)
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ total: 0 }] })
        .mockResolvedValueOnce({ rows: [{ pendente: '0' }] });
      const r = await service.resumoPacienteProfissional('u1', 'pac1');
      expect(r.proxima_consulta).toBeNull();
    });
  });

  describe('consultasPacienteProfissional', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.consultasPacienteProfissional('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista as consultas autonomas', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'a1' }] });
      const r = await service.consultasPacienteProfissional('u1', 'pac1');
      expect(r).toHaveLength(1);
    });
  });

  describe('pagamentosPacienteProfissional', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.pagamentosPacienteProfissional('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('monta o pacote com valor definido', async () => {
      db.query
        .mockResolvedValueOnce(prof)
        .mockResolvedValueOnce({ rows: [{ valor_consulta: '200.00' }] })
        .mockResolvedValueOnce({ rows: [{ total_pago: '400.00', pendente: '200.00' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'pg1' }] });
      const r = await service.pagamentosPacienteProfissional('u1', 'pac1');
      expect(r.valor_consulta).toBe('200.00');
      expect(r.pagamentos).toHaveLength(1);
    });
    it('valor_consulta null quando nao ha vinculo', async () => {
      db.query
        .mockResolvedValueOnce(prof)
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ total_pago: '0', pendente: '0' }] })
        .mockResolvedValueOnce({ rows: [] });
      const r = await service.pagamentosPacienteProfissional('u1', 'pac1');
      expect(r.valor_consulta).toBeNull();
    });
  });

  describe('definirValorConsultaProfissional', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.definirValorConsultaProfissional('u1', 'pac1', 100)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o paciente nao e vinculado', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.definirValorConsultaProfissional('u1', 'pac1', 100)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('grava o valor', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'v1', valor_consulta: '100.00' }] });
      const r = await service.definirValorConsultaProfissional('u1', 'pac1', 100);
      expect(r.valor_consulta).toBe('100.00');
    });
  });

  describe('atualizarStatusPagamentoProfissional', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.atualizarStatusPagamentoProfissional('u1', 'pg1', 'PAGAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o pagamento nao existe', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.atualizarStatusPagamentoProfissional('u1', 'pg1', 'PAGAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('PAGAR: Conflict se nao pendente / sucesso se pendente', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PAGO' }] });
      await expect(service.atualizarStatusPagamentoProfissional('u1', 'pg1', 'PAGAR')).rejects.toBeInstanceOf(ConflictException);
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PENDENTE' }] }).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PAGO' }] });
      expect((await service.atualizarStatusPagamentoProfissional('u1', 'pg1', 'PAGAR')).status).toBe('PAGO');
    });
    it('CANCELAR: Conflict se nao pendente / sucesso se pendente', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PAGO' }] });
      await expect(service.atualizarStatusPagamentoProfissional('u1', 'pg1', 'CANCELAR')).rejects.toBeInstanceOf(ConflictException);
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PENDENTE' }] }).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'CANCELADO' }] });
      expect((await service.atualizarStatusPagamentoProfissional('u1', 'pg1', 'CANCELAR')).status).toBe('CANCELADO');
    });
    it('REEMBOLSAR: Conflict se nao pago / sucesso se pago', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PENDENTE' }] });
      await expect(service.atualizarStatusPagamentoProfissional('u1', 'pg1', 'REEMBOLSAR')).rejects.toBeInstanceOf(ConflictException);
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PAGO' }] }).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'REEMBOLSADO' }] });
      expect((await service.atualizarStatusPagamentoProfissional('u1', 'pg1', 'REEMBOLSAR')).status).toBe('REEMBOLSADO');
    });
  });

  describe('desvincularPacienteProfissional', () => {
    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.desvincularPacienteProfissional('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o paciente nao e vinculado', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      await expect(service.desvincularPacienteProfissional('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('desvincula (soft delete) e devolve mensagem', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [{ id: 'v1' }] });
      const r = await service.desvincularPacienteProfissional('u1', 'pac1');
      expect(r.mensagem).toBe('Paciente desvinculado');
    });
  });

  describe('gerarCodigoPacienteUnico (privado)', () => {
    it('tenta de novo em colisao e retorna um codigo livre', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ '?column?': 1 }] }).mockResolvedValueOnce({ rows: [] });
      const codigo = await (service as any).gerarCodigoPacienteUnico();
      expect(typeof codigo).toBe('string');
    });
    it('desiste depois de 10 tentativas', async () => {
      db.query.mockResolvedValue({ rows: [{ '?column?': 1 }] });
      await expect((service as any).gerarCodigoPacienteUnico()).rejects.toThrow('Não foi possível gerar um código único');
    });
  });

  describe('criarPacienteGerado', () => {
    const dados = { nome: 'Novo', cpf: '12345678901', dataNascimento: '2001-02-03', telefone: '81' };

    it('NotFound quando o profissional nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.criarPacienteGerado('u1', dados)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('cria o paciente SEM_ACESSO e o vinculo ATIVO', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] }); // prof + codigo unico
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 'pac1', codigo: '123456', nome: 'Novo' }] }) // INSERT paciente
        .mockResolvedValueOnce({}) // INSERT vinculo
        .mockResolvedValueOnce({}); // COMMIT
      const r = await service.criarPacienteGerado('u1', dados);
      expect(r.id).toBe('pac1');
      expect(client.query).toHaveBeenCalledWith('COMMIT');
    });
    it('Conflict quando o CPF ja existe (ROLLBACK)', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      client.query.mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23505', constraint: 'paciente_cpf_key' });
      await expect(service.criarPacienteGerado('u1', dados)).rejects.toBeInstanceOf(ConflictException);
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    });
    it('repassa erro desconhecido da transacao', async () => {
      db.query.mockResolvedValueOnce(prof).mockResolvedValueOnce({ rows: [] });
      client.query.mockResolvedValueOnce({}).mockRejectedValueOnce({ code: 'outro' });
      await expect(service.criarPacienteGerado('u1', dados)).rejects.toMatchObject({ code: 'outro' });
    });
  });
});
