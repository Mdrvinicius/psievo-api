import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { DisponibilidadeService } from '../disponibilidade/disponibilidade.service'; 

@Injectable()
export class ClinicaService {
  constructor(
    private readonly db: DatabaseService,
    private readonly disponibilidadeService: DisponibilidadeService, 
  ) {}

  async solicitar(idUsuario: string, idClinica: string): Promise<any> {
    // 1. traduz o usuario logado -> id do paciente
    const pacienteResult = await this.db.query(
      `SELECT id FROM paciente WHERE id_usuario = $1`,
      [idUsuario],
    );
    const paciente = pacienteResult.rows[0];
    if (!paciente) {
      throw new NotFoundException('Paciente não encontrado');
    }

    // 2. confere se a clinica existe
    const clinicaResult = await this.db.query(
      `SELECT id FROM clinica WHERE id = $1`,
      [idClinica],
    );
    if (!clinicaResult.rows[0]) {
      throw new NotFoundException('Clínica não encontrada');
    }

    // 3. busca vinculo existente entre esse paciente e essa clinica
    const existente = await this.db.query(
      `SELECT id, status FROM paciente_clinica
       WHERE id_paciente = $1 AND id_clinica = $2`,
      [paciente.id, idClinica],
    );
    const vinculo = existente.rows[0];

    // 3a. ja SOLICITADO ou ATIVO -> bloqueia
    if (vinculo && (vinculo.status === 'SOLICITADO' || vinculo.status === 'ATIVO')) {
      throw new ConflictException('Você já tem uma solicitação com esta clínica');
    }

    // 3b. existe mas RECUSADO/ENCERRADO -> reaproveita a linha
    if (vinculo) {
      const reaberto = await this.db.query(
        `UPDATE paciente_clinica
         SET status = 'SOLICITADO', data_solicitacao = now(), data_resposta = NULL
         WHERE id = $1
         RETURNING id, status, data_solicitacao`,
        [vinculo.id],
      );
      return reaberto.rows[0];
    }

    // 4. nao existe -> cria novo
    const resultado = await this.db.query(
      `INSERT INTO paciente_clinica (id_paciente, id_clinica)
       VALUES ($1, $2)
       RETURNING id, status, data_solicitacao`,
      [paciente.id, idClinica],
    );
    return resultado.rows[0];
  }


  async buscar(filtros: { nome?: string; codigo?: string }): Promise<any[]> {
    const { nome, codigo } = filtros;

    // sem nome E sem codigo -> lista vazia (mesma regra de privacidade dos profissionais)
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

    const sql = `
      SELECT id, nome, codigo, cnpj
      FROM clinica
      WHERE ${condicoes.join(' AND ')}
      ORDER BY nome
      LIMIT 50
    `;
    const resultado = await this.db.query(sql, valores);
    return resultado.rows;
  }

    async solicitacoesPendentes(idUsuario: string): Promise<any[]> {
    // 1. traduz o usuario logado -> id da clinica (via administrador)
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }

    // 2. lista as solicitacoes PENDENTES de pacientes para essa clinica
    const resultado = await this.db.query(
      `SELECT pc.id, pc.data_solicitacao, p.nome AS nome_paciente, p.codigo AS codigo_paciente
       FROM paciente_clinica pc
       JOIN paciente p ON p.id = pc.id_paciente
       WHERE pc.id_clinica = $1 AND pc.status = 'SOLICITADO'
       ORDER BY pc.data_solicitacao DESC`,
      [admin.id_clinica],
    );
    return resultado.rows;
  }

    async responder(
    idUsuario: string,
    idVinculo: string,
    acao: 'ACEITAR' | 'RECUSAR',
  ): Promise<any> {
    // 1. traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }

    // 2. busca o vinculo e confere que é dessa clinica e esta pendente
    const vinculoResult = await this.db.query(
      `SELECT id, status FROM paciente_clinica
       WHERE id = $1 AND id_clinica = $2`,
      [idVinculo, admin.id_clinica],
    );
    const vinculo = vinculoResult.rows[0];
    if (!vinculo) {
      throw new NotFoundException('Solicitação não encontrada');
    }
    if (vinculo.status !== 'SOLICITADO') {
      throw new ConflictException('Esta solicitação já foi respondida');
    }

    // 3. define o novo status e atualiza
    const novoStatus = acao === 'ACEITAR' ? 'ATIVO' : 'RECUSADO';
    const resultado = await this.db.query(
      `UPDATE paciente_clinica
       SET status = $1, data_resposta = now()
       WHERE id = $2
       RETURNING id, status, data_resposta`,
      [novoStatus, idVinculo],
    );
    return resultado.rows[0];
  }

    async pacientes(
    idUsuario: string,
    filtros: { status?: string; busca?: string },
  ): Promise<any[]> {
    // 1. traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }

    // 2. monta as condicoes conforme busca/status
    const condicoes: string[] = [`pc.id_clinica = $1`];
    const valores: any[] = [admin.id_clinica];
    let i = 2;

    if (filtros.busca) {
      // com busca: ignora status, procura nome OU codigo em qualquer status
      condicoes.push(`(p.nome ILIKE $${i} OR p.codigo = $${i + 1})`);
      valores.push(`%${filtros.busca}%`);
      valores.push(filtros.busca);
      i += 2;
    } else {
      // sem busca: filtra por status (padrao ATIVO)
      const status = filtros.status === 'ENCERRADO' ? 'ENCERRADO' : 'ATIVO';
      condicoes.push(`pc.status = $${i}`);
      valores.push(status);
      i++;
    }

    // 3. busca os pacientes. "ultima_consulta" e "pagamento" vem null por ora.
    const sql = `
       SELECT
      p.id,
      p.nome,
      p.codigo,
      pc.status,
      (SELECT MAX(a.data)::text
         FROM agendamento a
        WHERE a.id_paciente = p.id
          AND a.id_clinica = pc.id_clinica
          AND a.status = 'REALIZADO') AS ultima_consulta,        -- <-- MUDOU (era NULL)
      (SELECT COALESCE(SUM(pg.valor), 0)
         FROM pagamento pg
        WHERE pg.id_paciente = p.id
          AND pg.id_clinica = pc.id_clinica
          AND pg.status = 'PENDENTE') AS pagamento_pendente       -- <-- MUDOU (era NULL AS pagamento)
    FROM paciente_clinica pc
    JOIN paciente p ON p.id = pc.id_paciente
    WHERE ${condicoes.join(' AND ')}
    ORDER BY p.nome
  `;
    const resultado = await this.db.query(sql, valores);
    return resultado.rows;
  }

    async detalhesPaciente(idUsuario: string, idPaciente: string): Promise<any> {
    // 1. traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }

    // 2. busca o paciente E confirma que ele é vinculado A ESTA clinica
    const resultado = await this.db.query(
      `SELECT
         p.id,
         p.nome,
         p.codigo,
         p.telefone,
         p.data_nascimento::text,
         pc.status,
         pc.data_resposta::text AS vinculado_desde
       FROM paciente_clinica pc
       JOIN paciente p ON p.id = pc.id_paciente
       WHERE pc.id_clinica = $1 AND pc.id_paciente = $2`,
      [admin.id_clinica, idPaciente],
    );
    const paciente = resultado.rows[0];
    if (!paciente) {
      throw new NotFoundException('Paciente não encontrado nesta clínica');
    }

    const atribuidos = await this.profissionaisAtribuidos(admin.id_clinica, idPaciente);

    return { ...paciente, profissionais_atribuidos: atribuidos,   

    };
  }

    async profissionaisAtribuidos(idClinica: string, idPaciente: string): Promise<any[]> {
    const resultado = await this.db.query(
       `SELECT
       a.id AS id_atribuicao,
       pr.id AS id_profissional,
       pr.nome,
       pr.profissao,
       pr.registro,
       pr.rqe,
       a.criado_em::text AS atribuido_em
     FROM atribuicao a
     JOIN profissional pr ON pr.id = a.id_profissional
     WHERE a.id_clinica = $1 AND a.id_paciente = $2 AND a.ativo = true
     ORDER BY pr.nome`,
    [idClinica, idPaciente],
  );
  return resultado.rows;
}

    async atribuirProfissional(
    idUsuario: string,
    idPaciente: string,
    idProfissional: string,
  ): Promise<any> {
    // 1. traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }
    const idClinica = admin.id_clinica;

    // 2. confere que o PACIENTE é vinculado ATIVO a esta clinica
    const pacienteVinc = await this.db.query(
      `SELECT id FROM paciente_clinica
       WHERE id_clinica = $1 AND id_paciente = $2 AND status = 'ATIVO'`,
      [idClinica, idPaciente],
    );
    if (!pacienteVinc.rows[0]) {
      throw new NotFoundException('Paciente não está vinculado a esta clínica');
    }

    // 3. confere que o PROFISSIONAL é vinculado ATIVO a esta clinica
    const profVinc = await this.db.query(
      `SELECT id FROM profissional_clinica
       WHERE id_clinica = $1 AND id_profissional = $2 AND status = 'ATIVO'`,
      [idClinica, idProfissional],
    );
    if (!profVinc.rows[0]) {
      throw new ConflictException('Este profissional não faz parte da clínica');
    }

    // 4. cria a atribuicao (se ja existir, reativa - upsert)
    const resultado = await this.db.query(
      `INSERT INTO atribuicao (id_paciente, id_profissional, id_clinica)
       VALUES ($1, $2, $3)
       ON CONFLICT (id_paciente, id_profissional, id_clinica)
       DO UPDATE SET ativo = true
       RETURNING id, ativo`,
      [idPaciente, idProfissional, idClinica],
    );
    return resultado.rows[0];
  }

    async removerAtribuicao(idUsuario: string, idAtribuicao: string): Promise<any> {
    // 1. traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }

    // 2. marca a atribuicao como inativa (confere que é desta clinica)
    const resultado = await this.db.query(
      `UPDATE atribuicao SET ativo = false
       WHERE id = $1 AND id_clinica = $2 AND ativo = true
       RETURNING id`,
      [idAtribuicao, admin.id_clinica],
    );
    if (!resultado.rows[0]) {
      throw new NotFoundException('Atribuição não encontrada');
    }
    return { mensagem: 'Profissional removido' };
  }

    async desvincularPaciente(idUsuario: string, idPaciente: string): Promise<any> {
    // 1. traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }
    const idClinica = admin.id_clinica;

    const client = await this.db.getClient();
    try {
      await client.query('BEGIN');

      // 2. encerra o vinculo do paciente com a clinica
      const vinc = await client.query(
        `UPDATE paciente_clinica SET status = 'ENCERRADO', data_resposta = now()
         WHERE id_clinica = $1 AND id_paciente = $2 AND status = 'ATIVO'
         RETURNING id`,
        [idClinica, idPaciente],
      );
      if (!vinc.rows[0]) {
        throw new NotFoundException('Paciente não está vinculado a esta clínica');
      }

      // 3. desativa todas as atribuicoes desse paciente nesta clinica
      await client.query(
        `UPDATE atribuicao SET ativo = false
         WHERE id_clinica = $1 AND id_paciente = $2 AND ativo = true`,
        [idClinica, idPaciente],
      );

      await client.query('COMMIT');
    } catch (erro) {
      await client.query('ROLLBACK');
      throw erro;
    } finally {
      client.release();
    }

    return { mensagem: 'Paciente desvinculado da clínica' };
  }


   async minhasClinicas(idUsuario: string): Promise<any[]> {
    // 1. traduz o usuario logado -> id do paciente
    const pacienteResult = await this.db.query(
      `SELECT id FROM paciente WHERE id_usuario = $1`,
      [idUsuario],
    );
    const paciente = pacienteResult.rows[0];
    if (!paciente) {
      throw new NotFoundException('Paciente não encontrado');
    }

    // 2. lista as clinicas vinculadas (ATIVO e SOLICITADO), com dados da clinica
    const resultado = await this.db.query(
      `SELECT
         pc.id AS id_vinculo,
         pc.status,
         c.id AS id_clinica,
         c.nome,
         c.codigo
       FROM paciente_clinica pc
       JOIN clinica c ON c.id = pc.id_clinica
       WHERE pc.id_paciente = $1 AND pc.status IN ('ATIVO', 'SOLICITADO')
       ORDER BY c.nome`,
      [paciente.id],
    );
    return resultado.rows;
  }

    async consultasPaciente(idUsuario: string, idPaciente: string): Promise<any[]> {
    // 1. traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }

    // 2. lista as consultas desse paciente NESTA clinica
    const resultado = await this.db.query(
      `SELECT
         a.id,
         a.data::text,
         a.hora_inicio,
         a.hora_fim,
         a.status,
         pr.nome AS nome_profissional
       FROM agendamento a
       JOIN profissional pr ON pr.id = a.id_profissional
       WHERE a.id_clinica = $1 AND a.id_paciente = $2
       ORDER BY a.data DESC, a.hora_inicio DESC`,
      [admin.id_clinica, idPaciente],
    );
    return resultado.rows;
  }

  async resumoPaciente(idUsuario: string, idPaciente: string): Promise<any> {    
  // 1. traduz o usuario logado -> id da clinica
  const adminResult = await this.db.query(
    `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
    [idUsuario],
  );
  const admin = adminResult.rows[0];
  if (!admin) {
    throw new NotFoundException('Clínica não encontrada');
  }
  const idClinica = admin.id_clinica;

  // 2. quantos profissionais ATIVOS estao atribuidos a esse paciente nesta clinica
  const atribuidosResult = await this.db.query(
    `SELECT COUNT(*)::int AS total
     FROM atribuicao
     WHERE id_clinica = $1 AND id_paciente = $2 AND ativo = true`,
    [idClinica, idPaciente],
  );
  const profissionaisAtribuidos = atribuidosResult.rows[0].total;

  // 3. proxima consulta futura (ainda vai acontecer)
  const proximaResult = await this.db.query(
    `SELECT a.data::text, a.hora_inicio, pr.nome AS nome_profissional
     FROM agendamento a
     JOIN profissional pr ON pr.id = a.id_profissional
     WHERE a.id_clinica = $1 AND a.id_paciente = $2
       AND a.status IN ('AGENDADO', 'CONFIRMADO')
       AND a.data >= CURRENT_DATE
     ORDER BY a.data ASC, a.hora_inicio ASC
     LIMIT 1`,
    [idClinica, idPaciente],
  );
  const proximaConsulta = proximaResult.rows[0] || null;

  // 4. quantas consultas ja foram REALIZADAS
  const realizadasResult = await this.db.query(
    `SELECT COUNT(*)::int AS total
     FROM agendamento
     WHERE id_clinica = $1 AND id_paciente = $2 AND status = 'REALIZADO'`,
    [idClinica, idPaciente],
  );
  const consultasRealizadas = realizadasResult.rows[0].total;

  // 5. monta o resumo. pagamento_pendente fica null ate existir a fatia de pagamentos.
  return {
    profissionais_atribuidos: profissionaisAtribuidos,
    proxima_consulta: proximaConsulta,
    consultas_realizadas: consultasRealizadas,
    pagamento_pendente: null,
  };
}


async definirValorConsulta(idUsuario: string, idPaciente: string, valor: number): Promise<any> {   
  // 1. traduz o usuario logado -> id da clinica
  const adminResult = await this.db.query(
    `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
    [idUsuario],
  );
  const admin = adminResult.rows[0];
  if (!admin) {
    throw new NotFoundException('Clínica não encontrada');
  }

  // 2. grava o valor_consulta no vinculo paciente<->clinica.
  //    o WHERE com id_clinica garante que a clinica so mexe no SEU paciente.
  const resultado = await this.db.query(
    `UPDATE paciente_clinica SET valor_consulta = $1
     WHERE id_clinica = $2 AND id_paciente = $3
     RETURNING id, valor_consulta`,
    [valor, admin.id_clinica, idPaciente],
  );
  if (!resultado.rows[0]) {
    throw new NotFoundException('Paciente não está vinculado a esta clínica');
  }
  return resultado.rows[0];
}

async pagamentosPaciente(idUsuario: string, idPaciente: string): Promise<any> { 
  // 1. traduz o usuario logado -> id da clinica
  const adminResult = await this.db.query(
    `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
    [idUsuario],
  );
  const admin = adminResult.rows[0];
  if (!admin) {
    throw new NotFoundException('Clínica não encontrada');
  }
  const idClinica = admin.id_clinica;

  // 2. valor atual da consulta (vem do vinculo; null se ainda nao definido)
  const vinc = await this.db.query(
    `SELECT valor_consulta FROM paciente_clinica
     WHERE id_clinica = $1 AND id_paciente = $2`,
    [idClinica, idPaciente],
  );
  const valorConsulta = vinc.rows[0]?.valor_consulta ?? null;

  // 3. resumo: soma dos PAGOS e soma dos PENDENTES
  const resumo = await this.db.query(
    `SELECT
       COALESCE(SUM(valor) FILTER (WHERE status = 'PAGO'), 0)     AS total_pago,
       COALESCE(SUM(valor) FILTER (WHERE status = 'PENDENTE'), 0) AS pendente
     FROM pagamento
     WHERE id_clinica = $1 AND id_paciente = $2`,
    [idClinica, idPaciente],
  );

  // 4. a lista de pagamentos, com a DATA vinda da consulta (agendamento)
  const lista = await this.db.query(
    `SELECT pg.id, a.data::text, pg.valor, pg.status
     FROM pagamento pg
     JOIN agendamento a ON a.id = pg.id_agendamento
     WHERE pg.id_clinica = $1 AND pg.id_paciente = $2
     ORDER BY a.data DESC`,
    [idClinica, idPaciente],
  );

  // 5. monta o pacote que a aba inteira consome
  return {
    valor_consulta: valorConsulta,
    total_pago: resumo.rows[0].total_pago,
    pendente: resumo.rows[0].pendente,
    pagamentos: lista.rows,
  };
}

async atualizarStatusPagamento(    
  idUsuario: string,
  idPagamento: string,
  acao: 'PAGAR' | 'CANCELAR' | 'REEMBOLSAR',
): Promise<any> {
  // 1. traduz o usuario logado -> id da clinica
  const adminResult = await this.db.query(
    `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
    [idUsuario],
  );
  const admin = adminResult.rows[0];
  if (!admin) {
    throw new NotFoundException('Clínica não encontrada');
  }

  // 2. busca o pagamento e confere que é desta clinica (isolamento multi-tenant)
  const pagResult = await this.db.query(
    `SELECT id, status FROM pagamento
     WHERE id = $1 AND id_clinica = $2`,
    [idPagamento, admin.id_clinica],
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

async profissionaisDaClinica(idUsuario: string, busca?: string): Promise<any[]> {   
  // 1. traduz o usuario logado -> id da clinica
  const adminResult = await this.db.query(
    `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
    [idUsuario],
  );
  const admin = adminResult.rows[0];
  if (!admin) {
    throw new NotFoundException('Clínica não encontrada');
  }

  // 2. monta as condicoes: profissionais ATIVOS desta clinica
  const condicoes: string[] = [`pc.id_clinica = $1`, `pc.status = 'ATIVO'`];
  const valores: any[] = [admin.id_clinica];
  let i = 2;

  if (busca) {
    // busca por nome (parcial) OU codigo (exato), igual ao de pacientes
    condicoes.push(`(pr.nome ILIKE $${i} OR pr.codigo = $${i + 1})`);
    valores.push(`%${busca}%`);
    valores.push(busca);
    i += 2;
  }

  // 3. lista os profissionais vinculados
  const sql = `
    SELECT pr.id, pr.nome, pr.profissao, pr.registro, pr.codigo
    FROM profissional_clinica pc
    JOIN profissional pr ON pr.id = pc.id_profissional
    WHERE ${condicoes.join(' AND ')}
    ORDER BY pr.nome
  `;
  const resultado = await this.db.query(sql, valores);
  return resultado.rows;
}

async acompanhamento(idUsuario: string, mes?: string): Promise<any[]> {   
  // 1. traduz o usuario logado -> id da clinica
  const adminResult = await this.db.query(
    `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
    [idUsuario],
  );
  const admin = adminResult.rows[0];
  if (!admin) {
    throw new NotFoundException('Clínica não encontrada');
  }

  // mes de referencia: "YYYY-MM" -> primeiro dia do mes; sem mes = mes atual 
  const refMes = mes ? `${mes}-01` : null;                                    

  // 2. um card por profissional ATIVO da clinica, com os indicadores
  const resultado = await this.db.query(
    `SELECT
       pr.id,
       pr.nome,
       pr.profissao,
       pc.status,
       (SELECT COUNT(*)::int FROM atribuicao a
          WHERE a.id_profissional = pr.id AND a.id_clinica = $1 AND a.ativo = true
       ) AS pacientes_ativos,
       (SELECT COUNT(*)::int FROM agendamento ag
          WHERE ag.id_profissional = pr.id AND ag.id_clinica = $1 AND ag.status = 'REALIZADO'
            AND date_trunc('month', ag.data) = date_trunc('month', COALESCE($2::date, CURRENT_DATE))
       ) AS atend_mes,
       (SELECT COUNT(*)::int FROM agendamento ag
          WHERE ag.id_profissional = pr.id AND ag.id_clinica = $1 AND ag.status = 'REALIZADO'
            AND ag.data = CURRENT_DATE
       ) AS atend_hoje
     FROM profissional_clinica pc
     JOIN profissional pr ON pr.id = pc.id_profissional
     WHERE pc.id_clinica = $1 AND pc.status = 'ATIVO'
     ORDER BY pr.nome`,
    [admin.id_clinica, refMes],   
  );
  return resultado.rows;
}

async detalheProfissional(idUsuario: string, idProfissional: string): Promise<any> {
  // 1. traduz o usuario logado -> id da clinica
  const adminResult = await this.db.query(
    `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
    [idUsuario],
  );
  const admin = adminResult.rows[0];
  if (!admin) {
    throw new NotFoundException('Clínica não encontrada');
  }

  // 2. perfil + vinculo + pacientes ativos, so se for desta clinica
  const resultado = await this.db.query(
    `SELECT
       pr.id, pr.nome, pr.codigo, pr.profissao, pr.registro, pr.rqe, pr.telefone,
       u.email,
       pc.status,
       pc.data_resposta::text AS vinculado_em,                  
       (SELECT COUNT(*)::int FROM atribuicao a                  
          WHERE a.id_profissional = pr.id AND a.id_clinica = $2 AND a.ativo = true 
       ) AS pacientes_ativos                                    
     FROM profissional_clinica pc
     JOIN profissional pr ON pr.id = pc.id_profissional
     JOIN usuario u ON u.id = pr.id_usuario
     WHERE pc.id_profissional = $1 AND pc.id_clinica = $2`,
    [idProfissional, admin.id_clinica],
  );
  const profissional = resultado.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado nesta clínica');
  }

  // 3. resumo de horario (vem da disponibilidade)               
  const dispResult = await this.db.query(                        
    `SELECT dia_semana, hora_inicio, hora_fim                    
     FROM disponibilidade WHERE id_profissional = $1`,           
    [idProfissional],                                            
  );                                                             
  const regras = dispResult.rows;                                

  const ordem = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB', 'DOM']; 
  const horarioDias = regras                                   
    .map((r) => r.dia_semana)                                 
    .sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b));        
  const horarioInicio = regras.length                            
    ? regras.map((r) => r.hora_inicio).sort()[0]                 
    : null;                                                      
  const horarioFim = regras.length                               
    ? regras.map((r) => r.hora_fim).sort().slice(-1)[0]          
    : null;                                                      

  return {                                                       
    ...profissional,
    horario_dias: horarioDias,                                   
    horario_inicio: horarioInicio,                               
    horario_fim: horarioFim,                                     
  };
}

  // agenda de UM profissional, para a clinica ver (somente leitura, com privacidade)
    async agendaProfissional(
    idUsuario: string,
    idProfissional: string,
    inicioSemana: string,
  ): Promise<any> {
    // 1. traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }

    // 2. confirma o vinculo E ja pega nome/profissao pro cabecalho 
    const profResult = await this.db.query(                         
      `SELECT pr.nome, pr.profissao                                 
       FROM profissional_clinica pc                                 
       JOIN profissional pr ON pr.id = pc.id_profissional           
       WHERE pc.id_profissional = $1 AND pc.id_clinica = $2`,       
      [idProfissional, admin.id_clinica],
    );
    const profissional = profResult.rows[0];                        
    if (!profissional) {                                            
      throw new NotFoundException('Profissional não encontrado nesta clínica');
    }

    // 3. monta a grade com a regra de privacidade
    const grade = await this.disponibilidadeService.gradeSemanaClinica(
      idProfissional,
      inicioSemana,
      admin.id_clinica,
    );

    // 4. devolve o cabecalho (nome/profissao) + a grade             
    return {                                                       
      profissional: {                                             
        nome: profissional.nome,                                 
        profissao: profissional.profissao,                    
      },                                                          
      ...grade,                                                   
    };
  }               

  async encerrarVinculoProfissional(idUsuario: string, idProfissional: string): Promise<any> {   
  // 1. traduz o usuario logado -> id da clinica
  const adminResult = await this.db.query(
    `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
    [idUsuario],
  );
  const admin = adminResult.rows[0];
  if (!admin) {
    throw new NotFoundException('Clínica não encontrada');
  }
  const idClinica = admin.id_clinica;

  const client = await this.db.getClient();
  try {
    await client.query('BEGIN');

    // 2. encerra o vinculo do profissional com a clinica
    const vinc = await client.query(
      `UPDATE profissional_clinica SET status = 'ENCERRADO', data_resposta = now()
       WHERE id_clinica = $1 AND id_profissional = $2 AND status = 'ATIVO'
       RETURNING id`,
      [idClinica, idProfissional],
    );
    if (!vinc.rows[0]) {
      throw new NotFoundException('Profissional não está vinculado a esta clínica');
    }

    // 3. desativa as atribuicoes desse profissional nesta clinica
    await client.query(
      `UPDATE atribuicao SET ativo = false
       WHERE id_clinica = $1 AND id_profissional = $2 AND ativo = true`,
      [idClinica, idProfissional],
    );

    await client.query('COMMIT');
  } catch (erro) {
    await client.query('ROLLBACK');
    throw erro;
  } finally {
    client.release();
  }

  return { mensagem: 'Profissional desvinculado da clínica' };
}




  async painelHoje(idUsuario: string): Promise<any> {
    // traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }
    const idClinica = admin.id_clinica;

    // agenda de hoje (status ativos) com nomes de paciente e profissional
    const agendaResult = await this.db.query(
      `SELECT a.id, a.hora_inicio, a.status,
              pac.nome AS nome_paciente,
              prof.nome AS nome_profissional
         FROM agendamento a
         JOIN paciente pac ON pac.id = a.id_paciente
         JOIN profissional prof ON prof.id = a.id_profissional
        WHERE a.id_clinica = $1
          AND a.data = CURRENT_DATE
          AND a.status NOT IN ('CANCELADO', 'REAGENDADO')
        ORDER BY a.hora_inicio`,
      [idClinica],
    );
    const agenda = agendaResult.rows;

    const atendimentosHoje = agenda.length;
    const confirmados = agenda.filter(
      (a: any) => a.status === 'CONFIRMADO' || a.status === 'REALIZADO',
    ).length;
    const pendentes = agenda.filter((a: any) => a.status === 'AGENDADO').length;

    // profissionais distintos atendendo hoje (nome + quantidade)
    const profissionaisResult = await this.db.query(
      `SELECT prof.id, prof.nome, COUNT(*)::int AS consultas
         FROM agendamento a
         JOIN profissional prof ON prof.id = a.id_profissional
        WHERE a.id_clinica = $1
          AND a.data = CURRENT_DATE
          AND a.status NOT IN ('CANCELADO', 'REAGENDADO')
        GROUP BY prof.id, prof.nome
        ORDER BY prof.nome`,
      [idClinica],
    );
    const profissionais = profissionaisResult.rows;

    return {
      atendimentosHoje,
      profissionaisAtendendo: profissionais.length,
      confirmados,
      pendentes,
      agenda,
      profissionais,
    };
  }

}