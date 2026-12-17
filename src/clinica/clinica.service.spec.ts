import { NotFoundException, ConflictException } from '@nestjs/common';
import { ClinicaService } from './clinica.service';

describe('ClinicaService', () => {
  let db: { query: jest.Mock; getClient: jest.Mock };
  let dispo: { gradeSemanaClinica: jest.Mock };
  let service: ClinicaService;
  let client: { query: jest.Mock; release: jest.Mock };
  const admin = { rows: [{ id_clinica: 'cli1' }] };

  beforeEach(() => {
    client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
    db = { query: jest.fn(), getClient: jest.fn().mockResolvedValue(client) };
    dispo = { gradeSemanaClinica: jest.fn() };
    service = new ClinicaService(db as any, dispo as any);
  });

  describe('solicitar', () => {
    it('NotFound quando o paciente nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitar('u1', 'cli1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando a clinica nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'pac1' }] }).mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitar('u1', 'cli1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando ja existe vinculo SOLICITADO/ATIVO', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'cli1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'ATIVO' }] });
      await expect(service.solicitar('u1', 'cli1')).rejects.toBeInstanceOf(ConflictException);
    });
    it('reaproveita a linha quando o vinculo estava RECUSADO/ENCERRADO', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'cli1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'RECUSADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'SOLICITADO' }] });
      const r = await service.solicitar('u1', 'cli1');
      expect(r.status).toBe('SOLICITADO');
      expect(db.query.mock.calls[3][0]).toContain('UPDATE paciente_clinica');
    });
    it('cria novo vinculo quando nao existe', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'pac1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'cli1' }] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ id: 'v2', status: 'SOLICITADO' }] });
      const r = await service.solicitar('u1', 'cli1');
      expect(db.query.mock.calls[3][0]).toContain('INSERT INTO paciente_clinica');
      expect(r.id).toBe('v2');
    });
  });

  describe('buscar', () => {
    it('sem nome e sem codigo retorna lista vazia sem consultar', async () => {
      const r = await service.buscar({});
      expect(r).toEqual([]);
      expect(db.query).not.toHaveBeenCalled();
    });
    it('busca por codigo', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'c1' }] });
      await service.buscar({ codigo: '123' });
      expect(db.query.mock.calls[0][0]).toContain('codigo = $1');
    });
    it('busca por nome', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await service.buscar({ nome: 'x' });
      expect(db.query.mock.calls[0][0]).toContain('ILIKE');
    });
    it('busca por codigo e nome juntos', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await service.buscar({ codigo: '1', nome: 'x' });
      expect(db.query.mock.calls[0][1]).toEqual(['1', '%x%']);
    });
  });

  describe('solicitacoesPendentes', () => {
    it('NotFound quando nao e admin de clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.solicitacoesPendentes('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista as pendentes da clinica', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'v1' }] });
      const r = await service.solicitacoesPendentes('u1');
      expect(r).toHaveLength(1);
    });
  });

  describe('responder', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.responder('u1', 'v1', 'ACEITAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o vinculo nao existe', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.responder('u1', 'v1', 'ACEITAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando ja respondido', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'ATIVO' }] });
      await expect(service.responder('u1', 'v1', 'ACEITAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('ACEITAR grava ATIVO', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'SOLICITADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'ATIVO' }] });
      await service.responder('u1', 'v1', 'ACEITAR');
      expect(db.query.mock.calls[2][1]).toEqual(['ATIVO', 'v1']);
    });
    it('RECUSAR grava RECUSADO', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'SOLICITADO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'v1', status: 'RECUSADO' }] });
      await service.responder('u1', 'v1', 'RECUSAR');
      expect(db.query.mock.calls[2][1]).toEqual(['RECUSADO', 'v1']);
    });
  });

  describe('pacientes', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.pacientes('u1', {})).rejects.toBeInstanceOf(NotFoundException);
    });
    it('com busca ignora status', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await service.pacientes('u1', { busca: 'joao' });
      expect(db.query.mock.calls[1][1]).toEqual(['cli1', '%joao%', 'joao']);
    });
    it('sem busca usa status ATIVO por padrao', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await service.pacientes('u1', {});
      expect(db.query.mock.calls[1][1]).toEqual(['cli1', 'ATIVO']);
    });
    it('sem busca com status ENCERRADO', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await service.pacientes('u1', { status: 'ENCERRADO' });
      expect(db.query.mock.calls[1][1]).toEqual(['cli1', 'ENCERRADO']);
    });
  });

  describe('detalhesPaciente', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.detalhesPaciente('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o paciente nao e desta clinica', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.detalhesPaciente('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('devolve o paciente com profissionais atribuidos', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'pac1', nome: 'Pac' }] })
        .mockResolvedValueOnce({ rows: [{ id_profissional: 'prof1', nome: 'Dr' }] });
      const r = await service.detalhesPaciente('u1', 'pac1');
      expect(r.profissionais_atribuidos).toHaveLength(1);
    });
  });

  describe('atribuirProfissional', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.atribuirProfissional('u1', 'pac1', 'prof1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o paciente nao e vinculado ATIVO', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.atribuirProfissional('u1', 'pac1', 'prof1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('Conflict quando o profissional nao faz parte da clinica', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'pc1' }] })
        .mockResolvedValueOnce({ rows: [] });
      await expect(service.atribuirProfissional('u1', 'pac1', 'prof1')).rejects.toBeInstanceOf(ConflictException);
    });
    it('cria/reativa a atribuicao (upsert)', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'pc1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'pcf1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'atr1', ativo: true }] });
      const r = await service.atribuirProfissional('u1', 'pac1', 'prof1');
      expect(r.ativo).toBe(true);
    });
  });

  describe('removerAtribuicao', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.removerAtribuicao('u1', 'atr1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando a atribuicao nao existe', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.removerAtribuicao('u1', 'atr1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('remove e devolve mensagem', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'atr1' }] });
      const r = await service.removerAtribuicao('u1', 'atr1');
      expect(r.mensagem).toBe('Profissional removido');
    });
  });

  describe('desvincularPaciente', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.desvincularPaciente('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound (ROLLBACK) quando o paciente nao e vinculado', async () => {
      db.query.mockResolvedValueOnce(admin);
      client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({ rows: [] }); // BEGIN, UPDATE vinc vazio
      await expect(service.desvincularPaciente('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    });
    it('desvincula e devolve mensagem', async () => {
      db.query.mockResolvedValueOnce(admin);
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 'v1' }] }) // UPDATE vinc
        .mockResolvedValueOnce({}) // UPDATE atribuicao
        .mockResolvedValueOnce({}); // COMMIT
      const r = await service.desvincularPaciente('u1', 'pac1');
      expect(r.mensagem).toContain('desvinculado');
    });
  });

  describe('minhasClinicas', () => {
    it('NotFound quando o paciente nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.minhasClinicas('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista as clinicas do paciente', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'pac1' }] }).mockResolvedValueOnce({ rows: [{ id_clinica: 'c1' }] });
      const r = await service.minhasClinicas('u1');
      expect(r).toHaveLength(1);
    });
  });

  describe('consultasPaciente', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.consultasPaciente('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista as consultas do paciente na clinica', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'a1' }] });
      const r = await service.consultasPaciente('u1', 'pac1');
      expect(r).toHaveLength(1);
    });
  });

  describe('resumoPaciente', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.resumoPaciente('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('monta o resumo com proxima consulta', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ total: 2 }] })
        .mockResolvedValueOnce({ rows: [{ data: '2026-05-10', hora_inicio: '09:00' }] })
        .mockResolvedValueOnce({ rows: [{ total: 5 }] });
      const r = await service.resumoPaciente('u1', 'pac1');
      expect(r).toMatchObject({ profissionais_atribuidos: 2, consultas_realizadas: 5 });
      expect(r.proxima_consulta).not.toBeNull();
    });
    it('proxima_consulta null quando nao ha futura', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ total: 0 }] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ total: 0 }] });
      const r = await service.resumoPaciente('u1', 'pac1');
      expect(r.proxima_consulta).toBeNull();
    });
  });

  describe('definirValorConsulta', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.definirValorConsulta('u1', 'pac1', 100)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o paciente nao e vinculado', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.definirValorConsulta('u1', 'pac1', 100)).rejects.toBeInstanceOf(NotFoundException);
    });
    it('grava o valor da consulta', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'v1', valor_consulta: '100.00' }] });
      const r = await service.definirValorConsulta('u1', 'pac1', 100);
      expect(r.valor_consulta).toBe('100.00');
    });
  });

  describe('pagamentosPaciente', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.pagamentosPaciente('u1', 'pac1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('monta o pacote de pagamentos (com valor definido)', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ valor_consulta: '150.00' }] })
        .mockResolvedValueOnce({ rows: [{ total_pago: '300.00', pendente: '150.00' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'pg1' }] });
      const r = await service.pagamentosPaciente('u1', 'pac1');
      expect(r.valor_consulta).toBe('150.00');
      expect(r.pagamentos).toHaveLength(1);
    });
    it('valor_consulta null quando nao ha vinculo', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ total_pago: '0', pendente: '0' }] })
        .mockResolvedValueOnce({ rows: [] });
      const r = await service.pagamentosPaciente('u1', 'pac1');
      expect(r.valor_consulta).toBeNull();
    });
  });

  describe('atualizarStatusPagamento', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.atualizarStatusPagamento('u1', 'pg1', 'PAGAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o pagamento nao existe', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.atualizarStatusPagamento('u1', 'pg1', 'PAGAR')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('PAGAR: Conflict se nao estiver PENDENTE', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PAGO' }] });
      await expect(service.atualizarStatusPagamento('u1', 'pg1', 'PAGAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('PAGAR: marca PAGO', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PENDENTE' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PAGO' }] });
      const r = await service.atualizarStatusPagamento('u1', 'pg1', 'PAGAR');
      expect(r.status).toBe('PAGO');
    });
    it('CANCELAR: Conflict se nao estiver PENDENTE', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PAGO' }] });
      await expect(service.atualizarStatusPagamento('u1', 'pg1', 'CANCELAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('CANCELAR: marca CANCELADO', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PENDENTE' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'CANCELADO' }] });
      const r = await service.atualizarStatusPagamento('u1', 'pg1', 'CANCELAR');
      expect(r.status).toBe('CANCELADO');
    });
    it('REEMBOLSAR: Conflict se nao estiver PAGO', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PENDENTE' }] });
      await expect(service.atualizarStatusPagamento('u1', 'pg1', 'REEMBOLSAR')).rejects.toBeInstanceOf(ConflictException);
    });
    it('REEMBOLSAR: marca REEMBOLSADO', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'PAGO' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'pg1', status: 'REEMBOLSADO' }] });
      const r = await service.atualizarStatusPagamento('u1', 'pg1', 'REEMBOLSAR');
      expect(r.status).toBe('REEMBOLSADO');
    });
  });

  describe('profissionaisDaClinica', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.profissionaisDaClinica('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('lista sem busca', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ id: 'pr1' }] });
      await service.profissionaisDaClinica('u1');
      expect(db.query.mock.calls[1][1]).toEqual(['cli1']);
    });
    it('lista com busca', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await service.profissionaisDaClinica('u1', 'ana');
      expect(db.query.mock.calls[1][1]).toEqual(['cli1', '%ana%', 'ana']);
    });
  });

  describe('acompanhamento', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.acompanhamento('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('usa o mes informado', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await service.acompanhamento('u1', '2026-05');
      expect(db.query.mock.calls[1][1]).toEqual(['cli1', '2026-05-01']);
    });
    it('usa null quando nao informa o mes', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await service.acompanhamento('u1');
      expect(db.query.mock.calls[1][1]).toEqual(['cli1', null]);
    });
  });

  describe('detalheProfissional', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.detalheProfissional('u1', 'prof1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o profissional nao e da clinica', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.detalheProfissional('u1', 'prof1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('monta o detalhe com resumo de horario quando ha regras', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'prof1', nome: 'Dr' }] })
        .mockResolvedValueOnce({ rows: [
          { dia_semana: 'QUA', hora_inicio: '08:00', hora_fim: '12:00' },
          { dia_semana: 'SEG', hora_inicio: '09:00', hora_fim: '17:00' },
        ] });
      const r = await service.detalheProfissional('u1', 'prof1');
      expect(r.horario_dias).toEqual(['SEG', 'QUA']);
      expect(r.horario_inicio).toBe('08:00');
      expect(r.horario_fim).toBe('17:00');
    });
    it('horario null quando nao ha regras de disponibilidade', async () => {
      db.query
        .mockResolvedValueOnce(admin)
        .mockResolvedValueOnce({ rows: [{ id: 'prof1', nome: 'Dr' }] })
        .mockResolvedValueOnce({ rows: [] });
      const r = await service.detalheProfissional('u1', 'prof1');
      expect(r.horario_inicio).toBeNull();
      expect(r.horario_fim).toBeNull();
    });
  });

  describe('agendaProfissional', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.agendaProfissional('u1', 'prof1', '2026-05-04')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o profissional nao e da clinica', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [] });
      await expect(service.agendaProfissional('u1', 'prof1', '2026-05-04')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('devolve cabecalho e grade', async () => {
      db.query.mockResolvedValueOnce(admin).mockResolvedValueOnce({ rows: [{ nome: 'Dr', profissao: 'PSICOLOGO' }] });
      dispo.gradeSemanaClinica.mockResolvedValue({ dias: [] });
      const r = await service.agendaProfissional('u1', 'prof1', '2026-05-04');
      expect(r.profissional.nome).toBe('Dr');
      expect(dispo.gradeSemanaClinica).toHaveBeenCalledWith('prof1', '2026-05-04', 'cli1');
    });
  });

  describe('encerrarVinculoProfissional', () => {
    it('NotFound sem clinica', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.encerrarVinculoProfissional('u1', 'prof1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound (ROLLBACK) quando o profissional nao e vinculado', async () => {
      db.query.mockResolvedValueOnce(admin);
      client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({ rows: [] });
      await expect(service.encerrarVinculoProfissional('u1', 'prof1')).rejects.toBeInstanceOf(NotFoundException);
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    });
    it('encerra e devolve mensagem', async () => {
      db.query.mockResolvedValueOnce(admin);
      client.query
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({ rows: [{ id: 'pc1' }] })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({});
      const r = await service.encerrarVinculoProfissional('u1', 'prof1');
      expect(r.mensagem).toContain('desvinculado');
    });
  });
});
