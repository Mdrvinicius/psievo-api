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
      `SELECT pc.id, pc.data_solicitacao, p.nome AS nome_paciente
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
}