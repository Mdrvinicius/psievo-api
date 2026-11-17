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
}