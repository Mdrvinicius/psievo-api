import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class ProntuarioService {
  constructor(private readonly db: DatabaseService) {}

    async listarProntuarios(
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

    // "tem relacao ativa" = vinculo direto ATIVO OU atribuicao ativa com este profissional
    const temRelacaoAtiva = `(
      EXISTS (SELECT 1 FROM vinculo v
              WHERE v.id_paciente = p.id
                AND v.id_profissional = $1
                AND v.status = 'ATIVO')
      OR EXISTS (SELECT 1 FROM atribuicao a
                 WHERE a.id_paciente = p.id
                   AND a.id_profissional = $1
                   AND a.ativo = true)
    )`;

    // "tem prontuario" = ja existe registro clinico deste prof com este paciente
    const temProntuario = `pr.id IS NOT NULL`;

    const valores: any[] = [profissional.id];
    let filtroAba: string;

    if (filtros.busca) {
      // busca: qualquer paciente do universo (relacao ativa OU prontuario) por nome/codigo
      valores.push(`%${filtros.busca}%`);
      valores.push(filtros.busca);
      filtroAba = `(${temRelacaoAtiva} OR ${temProntuario})
                   AND (p.nome ILIKE $2 OR p.codigo = $3)`;
    } else if (filtros.status === 'DESVINCULADOS') {
      // aba Desvinculados: tem prontuario (historico) mas NENHUMA relacao ativa
      filtroAba = `${temProntuario} AND NOT ${temRelacaoAtiva}`;
    } else {
      // aba Ativos (padrao): tem relacao ativa, mesmo sem prontuario/evolucao ainda
      filtroAba = temRelacaoAtiva;
    }

    const sql = `
      SELECT
        p.id AS id_paciente,
        p.nome,
        p.codigo,
        (SELECT MAX(e.criado_em)::text FROM evolucao e WHERE e.id_prontuario = pr.id) AS ultimo_registro,
        (SELECT COUNT(*)::int        FROM evolucao e WHERE e.id_prontuario = pr.id) AS registros
      FROM paciente p
      LEFT JOIN prontuario pr ON pr.id_paciente = p.id AND pr.id_profissional = $1
      WHERE ${filtroAba}
      ORDER BY ultimo_registro DESC NULLS LAST, p.nome
    `;
    const resultado = await this.db.query(sql, valores);
    return resultado.rows;
  }

  async abrirProntuario(idUsuario: string, idPaciente: string): Promise<any> {   // <-- NOVO (metodo inteiro)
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

  // 2. confere que o profissional TEM ou TEVE relacao com esse paciente
  //    (vinculo OU atribuicao, QUALQUER status -> leitura sobrevive ao desvinculo)
  const rel = await this.db.query(
    `SELECT 1
     WHERE EXISTS (SELECT 1 FROM vinculo    WHERE id_paciente = $1 AND id_profissional = $2)
        OR EXISTS (SELECT 1 FROM atribuicao WHERE id_paciente = $1 AND id_profissional = $2)`,
    [idPaciente, idProf],
  );
  if (!rel.rows[0]) {
    throw new NotFoundException('Paciente não encontrado para este profissional');
  }

  // 3. busca-ou-cria o prontuario (ON CONFLICT evita duplicata em acesso concorrente)
  await this.db.query(
    `INSERT INTO prontuario (id_paciente, id_profissional)
     VALUES ($1, $2)
     ON CONFLICT (id_paciente, id_profissional) DO NOTHING`,
    [idPaciente, idProf],
  );
  const prontuario = (await this.db.query(
    `SELECT id FROM prontuario WHERE id_paciente = $1 AND id_profissional = $2`,
    [idPaciente, idProf],
  )).rows[0];

  // 4. cabecalho: paciente + "vinculado desde" (a relacao mais antiga com este profissional)
  const paciente = (await this.db.query(
    `SELECT
       p.id, p.nome, p.telefone, p.data_nascimento::text,
       LEAST(
         (SELECT MIN(v.data_resposta) FROM vinculo v    WHERE v.id_paciente = p.id AND v.id_profissional = $2),
         (SELECT MIN(a.criado_em)     FROM atribuicao a WHERE a.id_paciente = p.id AND a.id_profissional = $2)
       )::text AS vinculado_desde
     FROM paciente p
     WHERE p.id = $1`,
    [idPaciente, idProf],
  )).rows[0];

  // 5. evolucoes (mais recentes primeiro), com conteudo completo + "editado em"
  const evolucoes = (await this.db.query(
    `SELECT id, conteudo, criado_em::text, atualizado_em::text, id_agendamento
     FROM evolucao
     WHERE id_prontuario = $1
     ORDER BY criado_em DESC`,
    [prontuario.id],
  )).rows;

  return {
    id_prontuario: prontuario.id,
    paciente,
    evolucoes,
  };
}

async atendimentosSemEvolucao(idUsuario: string, idPaciente: string): Promise<any[]> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. consultas REALIZADAS desse paciente com este profissional que AINDA NAO tem evolucao
  const resultado = await this.db.query(
    `SELECT a.id, a.data::text, a.hora_inicio, a.hora_fim
     FROM agendamento a
     WHERE a.id_profissional = $1
       AND a.id_paciente = $2
       AND a.status = 'REALIZADO'
       AND NOT EXISTS (SELECT 1 FROM evolucao e WHERE e.id_agendamento = a.id)
     ORDER BY a.data DESC, a.hora_inicio DESC`,
    [profissional.id, idPaciente],
  );
  return resultado.rows;
}

async criarEvolucao(   // <-- NOVO (metodo inteiro)
  idUsuario: string,
  idPaciente: string,
  dados: { conteudo: string; idAgendamento?: string },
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
  const idProf = profissional.id;

  // 2. valida a relacao + busca-ou-cria o prontuario (mesmo padrao do abrir)
  const rel = await this.db.query(
    `SELECT 1
     WHERE EXISTS (SELECT 1 FROM vinculo    WHERE id_paciente = $1 AND id_profissional = $2)
        OR EXISTS (SELECT 1 FROM atribuicao WHERE id_paciente = $1 AND id_profissional = $2)`,
    [idPaciente, idProf],
  );
  if (!rel.rows[0]) {
    throw new NotFoundException('Paciente não encontrado para este profissional');
  }
  await this.db.query(
    `INSERT INTO prontuario (id_paciente, id_profissional)
     VALUES ($1, $2)
     ON CONFLICT (id_paciente, id_profissional) DO NOTHING`,
    [idPaciente, idProf],
  );
  const prontuario = (await this.db.query(
    `SELECT id FROM prontuario WHERE id_paciente = $1 AND id_profissional = $2`,
    [idPaciente, idProf],
  )).rows[0];

  // 3. se veio atendimento vinculado, confere que e uma consulta REALIZADA deste prof com este paciente
  const idAgendamento = dados.idAgendamento || null;
  if (idAgendamento) {
    const consulta = await this.db.query(
      `SELECT 1 FROM agendamento
       WHERE id = $1 AND id_profissional = $2 AND id_paciente = $3 AND status = 'REALIZADO'`,
      [idAgendamento, idProf, idPaciente],
    );
    if (!consulta.rows[0]) {
      throw new BadRequestException('Atendimento inválido para vincular');
    }
  }

  // 4. cria a evolucao
  try {
    const resultado = await this.db.query(
      `INSERT INTO evolucao (id_prontuario, id_profissional, id_agendamento, conteudo)
       VALUES ($1, $2, $3, $4)
       RETURNING id, conteudo, criado_em::text, atualizado_em::text, id_agendamento`,
      [prontuario.id, idProf, idAgendamento, dados.conteudo],
    );
    return resultado.rows[0];
  } catch (erro: any) {
    // id_agendamento e UNIQUE: se essa consulta ja tem evolucao
    if (erro?.code === '23505') {
      throw new ConflictException('Este atendimento já tem uma evolução');
    }
    throw erro;
  }
}

async editarEvolucao(idUsuario: string, idEvolucao: string, conteudo: string): Promise<any> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. edita SO se a evolucao for deste profissional (sigilo: so o dono mexe)
  //    atualizado_em = now() -> vira o "Editado em" da tela
  const resultado = await this.db.query(
    `UPDATE evolucao
     SET conteudo = $1, atualizado_em = now()
     WHERE id = $2 AND id_profissional = $3
     RETURNING id, conteudo, criado_em::text, atualizado_em::text, id_agendamento`,
    [conteudo, idEvolucao, profissional.id],
  );
  if (!resultado.rows[0]) {
    throw new NotFoundException('Evolução não encontrada');
  }
  return resultado.rows[0];
}


}