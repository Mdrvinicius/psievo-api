import { Injectable, NotFoundException, ConflictException   } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { BuscarProfissionaisDto } from './dto/buscar-profissionais.dto';

@Injectable()
export class ProfissionalService {
  constructor(private readonly db: DatabaseService) {}

  async buscar(filtros: BuscarProfissionaisDto): Promise<any[]> {
    const { nome, codigo, profissao } = filtros;

    if (!nome && !codigo) {
      return [];
    }

    const condicoes: string[] = [];
    const valores: any[] = [];
    let i = 1;

    if (codigo) {
      condicoes.push(`codigo = $${i}`);
      valores.push(codigo);
      i++;
    }

    if (nome) {
      condicoes.push(`nome ILIKE $${i}`);
      valores.push(`%${nome}%`);
      i++;
    }

    if (profissao) {
      condicoes.push(`profissao = $${i}`);
      valores.push(profissao);
      i++;
    }

    const sql = `
      SELECT id, nome, registro, rqe, profissao, codigo
      FROM profissional
      WHERE ${condicoes.join(' AND ')}
      ORDER BY nome
      LIMIT 50
    `;

    const resultado = await this.db.query(sql, valores);
    return resultado.rows;
  }

  async pacientesDoProfissional(   // <-- NOVO (metodo inteiro)
  idUsuario: string,
  filtros: { status?: string; busca?: string },
): Promise<any[]> {
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. monta as condicoes (vinculo DIRETO desse profissional)
  const condicoes: string[] = [`v.id_profissional = $1`];
  const valores: any[] = [profissional.id];
  let i = 2;

  if (filtros.busca) {
    // com busca: ignora status, procura nome OU codigo em qualquer status
    condicoes.push(`(p.nome ILIKE $${i} OR p.codigo = $${i + 1})`);
    valores.push(`%${filtros.busca}%`);
    valores.push(filtros.busca);
    i += 2;
  } else {
    // sem busca: filtra por status. ATIVO (aba "Ativos") ou ENCERRADO (aba "Desvinculado")
    const status = filtros.status === 'ENCERRADO' ? 'ENCERRADO' : 'ATIVO';
    condicoes.push(`v.status = $${i}`);
    valores.push(status);
    i++;
  }

  // 3. busca os pacientes, com ultima_consulta e pagamento_pendente AUTONOMOS (id_clinica NULL)
  const sql = `
    SELECT
      p.id,
      p.nome,
      p.codigo,
      p.tipo,
      v.status,
      (SELECT MAX(a.data)::text
         FROM agendamento a
        WHERE a.id_paciente = p.id
          AND a.id_profissional = $1
          AND a.id_clinica IS NULL
          AND a.status = 'REALIZADO') AS ultima_consulta,
      (SELECT COALESCE(SUM(pg.valor), 0)
         FROM pagamento pg
         JOIN agendamento a ON a.id = pg.id_agendamento
        WHERE pg.id_paciente = p.id
          AND a.id_profissional = $1
          AND pg.id_clinica IS NULL
          AND pg.status = 'PENDENTE') AS pagamento_pendente
    FROM vinculo v
    JOIN paciente p ON p.id = v.id_paciente
    WHERE ${condicoes.join(' AND ')}
    ORDER BY p.nome
  `;
  const resultado = await this.db.query(sql, valores);
  return resultado.rows;
}

async detalhePacienteProfissional(idUsuario: string, idPaciente: string): Promise<any> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. busca o paciente E confirma que ele tem vinculo direto com ESTE profissional
  const resultado = await this.db.query(
    `SELECT
       p.id,
       p.nome,
       p.codigo,
       p.telefone,
       p.data_nascimento::text,
       v.status,
       v.data_resposta::text AS vinculado_desde
     FROM vinculo v
     JOIN paciente p ON p.id = v.id_paciente
     WHERE v.id_profissional = $1 AND v.id_paciente = $2`,
    [profissional.id, idPaciente],
  );
  const paciente = resultado.rows[0];
  if (!paciente) {
    throw new NotFoundException('Paciente não encontrado para este profissional');
  }
  return paciente;
}

async resumoPacienteProfissional(idUsuario: string, idPaciente: string): Promise<any> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }
  const idProf = profissional.id;

  // 2. proxima consulta AUTONOMA futura (ainda vai acontecer)
  const proximaResult = await this.db.query(
    `SELECT a.data::text, a.hora_inicio
     FROM agendamento a
     WHERE a.id_profissional = $1 AND a.id_paciente = $2
       AND a.id_clinica IS NULL
       AND a.status IN ('AGENDADO', 'CONFIRMADO')
       AND a.data >= CURRENT_DATE
     ORDER BY a.data ASC, a.hora_inicio ASC
     LIMIT 1`,
    [idProf, idPaciente],
  );
  const proximaConsulta = proximaResult.rows[0] || null;

  // 3. quantas consultas AUTONOMAS ja foram realizadas
  const realizadasResult = await this.db.query(
    `SELECT COUNT(*)::int AS total
     FROM agendamento
     WHERE id_profissional = $1 AND id_paciente = $2
       AND id_clinica IS NULL AND status = 'REALIZADO'`,
    [idProf, idPaciente],
  );
  const consultasRealizadas = realizadasResult.rows[0].total;

  // 4. pagamento pendente AUTONOMO (via join no agendamento pra chegar no profissional)
  const pendenteResult = await this.db.query(
    `SELECT COALESCE(SUM(pg.valor), 0) AS pendente
     FROM pagamento pg
     JOIN agendamento a ON a.id = pg.id_agendamento
     WHERE a.id_profissional = $1 AND pg.id_paciente = $2
       AND pg.id_clinica IS NULL AND pg.status = 'PENDENTE'`,
    [idProf, idPaciente],
  );
  const pagamentoPendente = pendenteResult.rows[0].pendente;

  // 5. monta o resumo (sem "profissionais atribuidos" — isso e so da clinica)
  return {
    proxima_consulta: proximaConsulta,
    consultas_realizadas: consultasRealizadas,
    pagamento_pendente: pagamentoPendente,
  };
}

async consultasPacienteProfissional(idUsuario: string, idPaciente: string): Promise<any[]> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. lista as consultas AUTONOMAS desse paciente com ESTE profissional
  const resultado = await this.db.query(
    `SELECT a.id, a.data::text, a.hora_inicio, a.hora_fim, a.status
     FROM agendamento a
     WHERE a.id_profissional = $1 AND a.id_paciente = $2 AND a.id_clinica IS NULL
     ORDER BY a.data DESC, a.hora_inicio DESC`,
    [profissional.id, idPaciente],
  );
  return resultado.rows;
}

async pagamentosPacienteProfissional(idUsuario: string, idPaciente: string): Promise<any> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }
  const idProf = profissional.id;

  // 2. valor atual da consulta (do VINCULO direto; null se ainda nao definido)
  const vinc = await this.db.query(
    `SELECT valor_consulta FROM vinculo
     WHERE id_profissional = $1 AND id_paciente = $2`,
    [idProf, idPaciente],
  );
  const valorConsulta = vinc.rows[0]?.valor_consulta ?? null;

  // 3. resumo: soma dos PAGOS e dos PENDENTES (autonomo, via join no agendamento)
  const resumo = await this.db.query(
    `SELECT
       COALESCE(SUM(pg.valor) FILTER (WHERE pg.status = 'PAGO'), 0)     AS total_pago,
       COALESCE(SUM(pg.valor) FILTER (WHERE pg.status = 'PENDENTE'), 0) AS pendente
     FROM pagamento pg
     JOIN agendamento a ON a.id = pg.id_agendamento
     WHERE a.id_profissional = $1 AND pg.id_paciente = $2 AND pg.id_clinica IS NULL`,
    [idProf, idPaciente],
  );

  // 4. a lista de pagamentos, com a DATA vinda da consulta
  const lista = await this.db.query(
    `SELECT pg.id, a.data::text, pg.valor, pg.status
     FROM pagamento pg
     JOIN agendamento a ON a.id = pg.id_agendamento
     WHERE a.id_profissional = $1 AND pg.id_paciente = $2 AND pg.id_clinica IS NULL
     ORDER BY a.data DESC`,
    [idProf, idPaciente],
  );

  // 5. monta o pacote que a aba inteira consome
  return {
    valor_consulta: valorConsulta,
    total_pago: resumo.rows[0].total_pago,
    pendente: resumo.rows[0].pendente,
    pagamentos: lista.rows,
  };
}

async definirValorConsultaProfissional(idUsuario: string, idPaciente: string, valor: number): Promise<any> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. grava o valor_consulta no VINCULO direto paciente<->profissional.
  //    o WHERE com id_profissional garante que ele so mexe no SEU paciente.
  const resultado = await this.db.query(
    `UPDATE vinculo SET valor_consulta = $1
     WHERE id_profissional = $2 AND id_paciente = $3
     RETURNING id, valor_consulta`,
    [valor, profissional.id, idPaciente],
  );
  if (!resultado.rows[0]) {
    throw new NotFoundException('Paciente não está vinculado a este profissional');
  }
  return resultado.rows[0];
}

async atualizarStatusPagamentoProfissional(   // <-- NOVO (metodo inteiro)
  idUsuario: string,
  idPagamento: string,
  acao: 'PAGAR' | 'CANCELAR' | 'REEMBOLSAR',
): Promise<any> {
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. busca o pagamento e confere que e de um atendimento AUTONOMO DESTE profissional
  //    (passa pelo agendamento, porque pagamento nao tem id_profissional)
  const pagResult = await this.db.query(
    `SELECT pg.id, pg.status
     FROM pagamento pg
     JOIN agendamento a ON a.id = pg.id_agendamento
     WHERE pg.id = $1 AND a.id_profissional = $2 AND pg.id_clinica IS NULL`,
    [idPagamento, profissional.id],
  );
  const pagamento = pagResult.rows[0];
  if (!pagamento) {
    throw new NotFoundException('Pagamento não encontrado');
  }

  // 3. aplica a transicao conforme a acao, validando o status de ORIGEM

  if (acao === 'PAGAR') {
    if (pagamento.status !== 'PENDENTE') {
      throw new ConflictException('Só é possível pagar um pagamento pendente');
    }
    const r = await this.db.query(
      `UPDATE pagamento SET status = 'PAGO', pago_em = now()
       WHERE id = $1
       RETURNING id, status, pago_em`,
      [idPagamento],
    );
    return r.rows[0];
  }

  if (acao === 'CANCELAR') {
    if (pagamento.status !== 'PENDENTE') {
      throw new ConflictException('Só é possível cancelar uma cobrança pendente');
    }
    const r = await this.db.query(
      `UPDATE pagamento SET status = 'CANCELADO'
       WHERE id = $1
       RETURNING id, status`,
      [idPagamento],
    );
    return r.rows[0];
  }

  // acao === 'REEMBOLSAR'
  if (pagamento.status !== 'PAGO') {
    throw new ConflictException('Só é possível reembolsar um pagamento já pago');
  }
  const r = await this.db.query(
    `UPDATE pagamento SET status = 'REEMBOLSADO'
     WHERE id = $1
     RETURNING id, status`,
    [idPagamento],
  );
  return r.rows[0];
}

async desvincularPacienteProfissional(idUsuario: string, idPaciente: string): Promise<any> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. encerra o vinculo direto. SOFT DELETE: so muda o status, NUNCA apaga.
  //    prontuario, consultas e pagamentos ficam intactos (ancorados em outras tabelas).
  const resultado = await this.db.query(
    `UPDATE vinculo SET status = 'ENCERRADO', data_resposta = now()
     WHERE id_profissional = $1 AND id_paciente = $2 AND status = 'ATIVO'
     RETURNING id`,
    [profissional.id, idPaciente],
  );
  if (!resultado.rows[0]) {
    throw new NotFoundException('Paciente não está vinculado a este profissional');
  }
  return { mensagem: 'Paciente desvinculado' };
}

// gera 6 digitos (mesmo gerador do AuthService)   // <-- NOVO
private gerarCodigo(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// tenta ate achar um codigo que ainda nao existe na tabela paciente   // <-- NOVO
private async gerarCodigoPacienteUnico(): Promise<string> {
  for (let tentativa = 0; tentativa < 10; tentativa++) {
    const codigo = this.gerarCodigo();
    const r = await this.db.query(`SELECT 1 FROM paciente WHERE codigo = $1`, [codigo]);
    if (r.rows.length === 0) {
      return codigo;
    }
  }
  throw new Error('Não foi possível gerar um código único');
}

async criarPacienteGerado(   // <-- NOVO (metodo inteiro)
  idUsuario: string,
  dados: { nome: string; cpf: string; dataNascimento: string; telefone: string },
): Promise<any> {
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  const codigo = await this.gerarCodigoPacienteUnico();

  // transacao: cria o paciente SEM_ACESSO E ja cria o vinculo ATIVO com este profissional
  const client = await this.db.getClient();
  try {
    await client.query('BEGIN');

    // 2. paciente gerado: sem login (id_usuario fica NULL), tipo SEM_ACESSO, criado por este profissional
    const pacienteResult = await client.query(
      `INSERT INTO paciente (codigo, nome, cpf, data_nascimento, telefone, tipo, id_profissional_criador)
       VALUES ($1, $2, $3, $4, $5, 'SEM_ACESSO', $6)
       RETURNING id, codigo, nome, data_nascimento::text, telefone, tipo`,
      [codigo, dados.nome, dados.cpf, dados.dataNascimento, dados.telefone, profissional.id],
    );
    const paciente = pacienteResult.rows[0];

    // 3. nasce JA vinculado (ATIVO) a este profissional, sem solicitar/aceitar
    await client.query(
      `INSERT INTO vinculo (id_paciente, id_profissional, status, data_resposta)
       VALUES ($1, $2, 'ATIVO', now())`,
      [paciente.id, profissional.id],
    );

    await client.query('COMMIT');
    return paciente;
  } catch (erro: any) {
    await client.query('ROLLBACK');
    // cpf e UNIQUE: se ja existe, 409 em vez do erro cru do banco
    if (erro?.code === '23505' && (erro.constraint ?? '').includes('cpf')) {
      throw new ConflictException('Este CPF já está cadastrado');
    }
    throw erro;
  } finally {
    client.release();
  }
}

}