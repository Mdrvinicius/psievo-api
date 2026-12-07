import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class ClinicaService {
  constructor(private readonly db: DatabaseService) {}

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
        NULL AS ultima_consulta,
        NULL AS pagamento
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
         pr.rqe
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

  async resumoPaciente(idUsuario: string, idPaciente: string): Promise<any> {   // <-- NOVO (metodo inteiro)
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


}