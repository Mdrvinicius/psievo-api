import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class VinculoService {
  constructor(private readonly db: DatabaseService) {}

  async solicitar(idUsuario: string, idProfissional: string): Promise<any> {
    // 1. traduz o usuario logado -> id do paciente
    const pacienteResult = await this.db.query(
      `SELECT id FROM paciente WHERE id_usuario = $1`,
      [idUsuario],
    );
    const paciente = pacienteResult.rows[0];
    if (!paciente) {
      throw new NotFoundException('Paciente não encontrado');
    }

    // 2. confere se o profissional existe
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id = $1`,
      [idProfissional],
    );
    if (!profResult.rows[0]) {
      throw new NotFoundException('Profissional não encontrado');
    }

    // 3. confere se ja existe vinculo SOLICITADO ou ATIVO com esse profissional
    const existente = await this.db.query(
      `SELECT id, status FROM vinculo
       WHERE id_paciente = $1 AND id_profissional = $2`,
      [paciente.id, idProfissional],
    );
    const vinculo = existente.rows[0];

    // 3a. se ja existe e esta SOLICITADO ou ATIVO -> bloqueia
    if (vinculo && (vinculo.status === 'SOLICITADO' || vinculo.status === 'ATIVO')) {
      throw new ConflictException('Você já tem uma solicitação com este profissional');
    }

    // 3b. se existe mas foi RECUSADO ou ENCERRADO -> reaproveita a linha
    if (vinculo) {
      const reaberto = await this.db.query(
        `UPDATE vinculo
         SET status = 'SOLICITADO', data_solicitacao = now(), data_resposta = NULL
         WHERE id = $1
         RETURNING id, status, data_solicitacao`,
        [vinculo.id],
      );
      return reaberto.rows[0];
    }

    // 4. nao existe nenhum -> cria um novo
    const resultado = await this.db.query(
      `INSERT INTO vinculo (id_paciente, id_profissional)
       VALUES ($1, $2)
       RETURNING id, status, data_solicitacao`,
      [paciente.id, idProfissional],
    );
    return resultado.rows[0];
  }

    async listarSolicitacoes(idUsuario: string): Promise<any[]> {
    // 1. traduz o usuario logado -> id do profissional
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const profissional = profResult.rows[0];
    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado');
    }

    // 2. busca as solicitacoes PENDENTES (status SOLICITADO) desse profissional
    const resultado = await this.db.query(
      `SELECT v.id, v.data_solicitacao, p.nome AS nome_paciente
       FROM vinculo v
       JOIN paciente p ON p.id = v.id_paciente
       WHERE v.id_profissional = $1 AND v.status = 'SOLICITADO'
       ORDER BY v.data_solicitacao DESC`,
      [profissional.id],
    );
    return resultado.rows;
  }

    async responder(
    idUsuario: string,
    idVinculo: string,
    acao: 'ACEITAR' | 'RECUSAR',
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

    
    const vinculoResult = await this.db.query(
      `SELECT id, status FROM vinculo
       WHERE id = $1 AND id_profissional = $2`,
      [idVinculo, profissional.id],
    );
    const vinculo = vinculoResult.rows[0];
    if (!vinculo) {
      throw new NotFoundException('Solicitação não encontrada');
    }
    if (vinculo.status !== 'SOLICITADO') {
      throw new ConflictException('Esta solicitação já foi respondida');
    }

    
    const novoStatus = acao === 'ACEITAR' ? 'ATIVO' : 'RECUSADO';

    
    const resultado = await this.db.query(
      `UPDATE vinculo
       SET status = $1, data_resposta = now()
       WHERE id = $2
       RETURNING id, status, data_resposta`,
      [novoStatus, idVinculo],
    );
    return resultado.rows[0];
  }

    async solicitarClinica(idUsuario: string, idProfissional: string): Promise<any> {
    // 1. traduz o usuario logado -> id da clinica (via administrador)
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }
    const idClinica = admin.id_clinica;

    // 2. confere se o profissional existe
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id = $1`,
      [idProfissional],
    );
    if (!profResult.rows[0]) {
      throw new NotFoundException('Profissional não encontrado');
    }

    // 3. busca vinculo existente entre essa clinica e esse profissional
    const existente = await this.db.query(
      `SELECT id, status FROM profissional_clinica
       WHERE id_clinica = $1 AND id_profissional = $2`,
      [idClinica, idProfissional],
    );
    const vinculo = existente.rows[0];

    // 3a. ja SOLICITADO ou ATIVO -> bloqueia
    if (vinculo && (vinculo.status === 'SOLICITADO' || vinculo.status === 'ATIVO')) {
      throw new ConflictException('Esta clínica já tem uma solicitação com este profissional');
    }

    // 3b. existe mas RECUSADO/ENCERRADO -> reaproveita a linha
    if (vinculo) {
      const reaberto = await this.db.query(
        `UPDATE profissional_clinica
         SET status = 'SOLICITADO', data_solicitacao = now(), data_resposta = NULL
         WHERE id = $1
         RETURNING id, status, data_solicitacao`,
        [vinculo.id],
      );
      return reaberto.rows[0];
    }

    // 4. nao existe -> cria novo
    const resultado = await this.db.query(
      `INSERT INTO profissional_clinica (id_clinica, id_profissional)
       VALUES ($1, $2)
       RETURNING id, status, data_solicitacao`,
      [idClinica, idProfissional],
    );
    return resultado.rows[0];
  }

    async listarSolicitacoesClinica(idUsuario: string): Promise<any[]> {
    // 1. traduz o usuario logado -> id do profissional
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const profissional = profResult.rows[0];
    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado');
    }

    // 2. busca as solicitacoes PENDENTES de clinicas para esse profissional
    const resultado = await this.db.query(
      `SELECT pc.id, pc.data_solicitacao, c.nome AS nome_clinica
       FROM profissional_clinica pc
       JOIN clinica c ON c.id = pc.id_clinica
       WHERE pc.id_profissional = $1 AND pc.status = 'SOLICITADO'
       ORDER BY pc.data_solicitacao DESC`,
      [profissional.id],
    );
    return resultado.rows;
  }

    async responderClinica(
    idUsuario: string,
    idVinculo: string,
    acao: 'ACEITAR' | 'RECUSAR',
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

    // 2. busca o vinculo e confere que é desse profissional e está pendente
    const vinculoResult = await this.db.query(
      `SELECT id, status FROM profissional_clinica
       WHERE id = $1 AND id_profissional = $2`,
      [idVinculo, profissional.id],
    );
    const vinculo = vinculoResult.rows[0];
    if (!vinculo) {
      throw new NotFoundException('Solicitação não encontrada');
    }
    if (vinculo.status !== 'SOLICITADO') {
      throw new ConflictException('Esta solicitação já foi respondida');
    }

    // 3. decide o novo status
    const novoStatus = acao === 'ACEITAR' ? 'ATIVO' : 'RECUSADO';

    // 4. atualiza
    const resultado = await this.db.query(
      `UPDATE profissional_clinica
       SET status = $1, data_resposta = now()
       WHERE id = $2
       RETURNING id, status, data_resposta`,
      [novoStatus, idVinculo],
    );
    return resultado.rows[0];
  }

    async meusProfissionais(idUsuario: string): Promise<any[]> {
  // 1. traduz o usuario logado -> id do paciente
  const pacienteResult = await this.db.query(
    `SELECT id FROM paciente WHERE id_usuario = $1`,
    [idUsuario],
  );
  const paciente = pacienteResult.rows[0];
  if (!paciente) {
    throw new NotFoundException('Paciente não encontrado');
  }

  // 2. lista os profissionais do paciente por DOIS caminhos (UNION):   // <-- MUDOU (antes era so o vinculo direto)
  //    (A) vinculo direto (autonomo) -> id_clinica NULL
  //    (B) atribuicao por clinica    -> id_clinica preenchido
  const resultado = await this.db.query(
    `SELECT
       v.id AS id_vinculo,
       v.status::text AS status,
       pr.id AS id_profissional,
       pr.nome, pr.registro, pr.rqe, pr.profissao,
       NULL::uuid AS id_clinica,
       NULL::text AS nome_clinica,
       'DIRETO' AS origem
     FROM vinculo v
     JOIN profissional pr ON pr.id = v.id_profissional
     WHERE v.id_paciente = $1 AND v.status IN ('ATIVO', 'SOLICITADO')

     UNION ALL

     SELECT
       NULL::uuid AS id_vinculo,
       'ATIVO' AS status,
       pr.id AS id_profissional,
       pr.nome, pr.registro, pr.rqe, pr.profissao,
       c.id AS id_clinica,
       c.nome AS nome_clinica,
       'CLINICA' AS origem
     FROM atribuicao a
     JOIN profissional pr ON pr.id = a.id_profissional
     JOIN clinica c ON c.id = a.id_clinica
     WHERE a.id_paciente = $1 AND a.ativo = true

     ORDER BY nome`,
    [paciente.id],
  );
  return resultado.rows;
}

    async meusProfissionaisClinica(idUsuario: string): Promise<any[]> {
    // 1. traduz o usuario logado -> id da clinica (via administrador)
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }

    // 2. lista os vinculos ATIVO ou SOLICITADO, com dados do profissional
    const resultado = await this.db.query(
      `SELECT
         pc.id AS id_vinculo,
         pc.status,
         pr.id AS id_profissional,
         pr.nome,
         pr.registro,
         pr.rqe,
         pr.profissao
       FROM profissional_clinica pc
       JOIN profissional pr ON pr.id = pc.id_profissional
       WHERE pc.id_clinica = $1 AND pc.status IN ('ATIVO', 'SOLICITADO', 'INATIVO')
       ORDER BY pr.nome`,
      [admin.id_clinica],
    );
    return resultado.rows;
  }

    async inativarOuReativar(
    idUsuario: string,
    idVinculo: string,
    acao: 'INATIVAR' | 'REATIVAR',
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

    // 2. busca o vinculo e confere que é dessa clinica
    const vinculoResult = await this.db.query(
      `SELECT id, status FROM profissional_clinica
       WHERE id = $1 AND id_clinica = $2`,
      [idVinculo, admin.id_clinica],
    );
    const vinculo = vinculoResult.rows[0];
    if (!vinculo) {
      throw new NotFoundException('Vínculo não encontrado');
    }

    // 3. confere se o estado atual permite a acao
    if (acao === 'INATIVAR' && vinculo.status !== 'ATIVO') {
      throw new ConflictException('Só é possível inativar um vínculo ativo');
    }
    if (acao === 'REATIVAR' && vinculo.status !== 'INATIVO') {
      throw new ConflictException('Só é possível reativar um vínculo inativo');
    }

    // 4. define o novo status e atualiza
    const novoStatus = acao === 'INATIVAR' ? 'INATIVO' : 'ATIVO';
    const resultado = await this.db.query(
      `UPDATE profissional_clinica
       SET status = $1
       WHERE id = $2
       RETURNING id, status`,
      [novoStatus, idVinculo],
    );
    return resultado.rows[0];
  }

}