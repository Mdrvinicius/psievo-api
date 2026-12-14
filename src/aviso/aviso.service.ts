import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class AvisoService {
  constructor(private readonly db: DatabaseService) {}

  // helper: traduz o usuario logado -> id do profissional (reusado nos 4 metodos)
  private async idProfissional(idUsuario: string): Promise<string> {
    const r = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const prof = r.rows[0];
    if (!prof) {
      throw new NotFoundException('Profissional não encontrado');
    }
    return prof.id;
  }

  async listarAvisos(idUsuario: string): Promise<any[]> {
    const idProf = await this.idProfissional(idUsuario);
    const r = await this.db.query(
      `SELECT id, titulo, conteudo, criado_em::text
       FROM aviso
       WHERE id_profissional = $1
       ORDER BY criado_em DESC`,
      [idProf],
    );
    return r.rows;
  }

  async criarAviso(idUsuario: string, dados: { titulo: string; conteudo: string }): Promise<any> {
    const idProf = await this.idProfissional(idUsuario);
    const r = await this.db.query(
      `INSERT INTO aviso (id_profissional, titulo, conteudo)
       VALUES ($1, $2, $3)
       RETURNING id, titulo, conteudo, criado_em::text`,
      [idProf, dados.titulo, dados.conteudo],
    );
    return r.rows[0];
  }

  async editarAviso(
    idUsuario: string,
    idAviso: string,
    dados: { titulo: string; conteudo: string },
  ): Promise<any> {
    const idProf = await this.idProfissional(idUsuario);
    const r = await this.db.query(
      `UPDATE aviso SET titulo = $1, conteudo = $2
       WHERE id = $3 AND id_profissional = $4
       RETURNING id, titulo, conteudo, criado_em::text`,
      [dados.titulo, dados.conteudo, idAviso, idProf],
    );
    if (!r.rows[0]) {
      throw new NotFoundException('Aviso não encontrado');
    }
    return r.rows[0];
  }

  async removerAviso(idUsuario: string, idAviso: string): Promise<any> {
    const idProf = await this.idProfissional(idUsuario);
    const r = await this.db.query(
      `DELETE FROM aviso
       WHERE id = $1 AND id_profissional = $2
       RETURNING id`,
      [idAviso, idProf],
    );
    if (!r.rows[0]) {
      throw new NotFoundException('Aviso não encontrado');
    }
    return { mensagem: 'Aviso removido' };
  }

    async avisosDoPaciente(idUsuario: string, idProfissional?: string): Promise<any[]> {
    // traduz o usuario -> paciente
    const pacienteResult = await this.db.query(
      `SELECT id FROM paciente WHERE id_usuario = $1`,
      [idUsuario],
    );
    const paciente = pacienteResult.rows[0];
    if (!paciente) {
      throw new NotFoundException('Paciente não encontrado');
    }

    // base: avisos dos profissionais que atendem o paciente (vinculo ATIVO OU atribuicao ativa)
    //       + avisos das clinicas em que o paciente e vinculado (paciente_clinica ATIVO)
    const condicoes: string[] = [
      `(
        av.id_profissional IN (
          SELECT id_profissional FROM vinculo    WHERE id_paciente = $1 AND status = 'ATIVO'
          UNION
          SELECT id_profissional FROM atribuicao WHERE id_paciente = $1 AND ativo = true
        )
        OR
        av.id_clinica IN (
          SELECT id_clinica FROM paciente_clinica WHERE id_paciente = $1 AND status = 'ATIVO'
        )
      )`,
    ];
    const valores: any[] = [paciente.id];
    let i = 2;

    // filtro opcional por profissional (quando aplicado, so os desse profissional;
    // avisos de clinica somem porque tem id_profissional nulo)
    if (idProfissional) {
      condicoes.push(`av.id_profissional = $${i}`);
      valores.push(idProfissional);
      i++;
    }

    const sql = `
      SELECT av.id, av.titulo, av.conteudo, av.criado_em::text,
             av.id_profissional, av.id_clinica,
             pr.nome AS nome_profissional,
             c.nome  AS nome_clinica,
             COALESCE(pr.nome, c.nome) AS origem,
             CASE WHEN av.id_clinica IS NOT NULL THEN 'CLINICA' ELSE 'PROFISSIONAL' END AS tipo
      FROM aviso av
      LEFT JOIN profissional pr ON pr.id = av.id_profissional
      LEFT JOIN clinica c       ON c.id  = av.id_clinica
      WHERE ${condicoes.join(' AND ')}
      ORDER BY av.criado_em DESC
    `;
    const resultado = await this.db.query(sql, valores);
    return resultado.rows;
  }

  // helper: traduz o usuario logado -> id da clinica (reusado nos 4 metodos da clinica)
  private async idClinica(idUsuario: string): Promise<string> {   // <-- NOVO
    const r = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = r.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }
    return admin.id_clinica;
  }

  async listarAvisosClinica(idUsuario: string): Promise<any[]> {   // <-- NOVO
    const idClin = await this.idClinica(idUsuario);
    const r = await this.db.query(
      `SELECT id, titulo, conteudo, criado_em::text
       FROM aviso
       WHERE id_clinica = $1
       ORDER BY criado_em DESC`,
      [idClin],
    );
    return r.rows;
  }

  async criarAvisoClinica(idUsuario: string, dados: { titulo: string; conteudo: string }): Promise<any> {   // <-- NOVO
    const idClin = await this.idClinica(idUsuario);
    const r = await this.db.query(
      `INSERT INTO aviso (id_clinica, titulo, conteudo)
       VALUES ($1, $2, $3)
       RETURNING id, titulo, conteudo, criado_em::text`,
      [idClin, dados.titulo, dados.conteudo],
    );
    return r.rows[0];
  }

  async editarAvisoClinica(
    idUsuario: string,
    idAviso: string,
    dados: { titulo: string; conteudo: string },
  ): Promise<any> {   // <-- NOVO
    const idClin = await this.idClinica(idUsuario);
    const r = await this.db.query(
      `UPDATE aviso SET titulo = $1, conteudo = $2
       WHERE id = $3 AND id_clinica = $4
       RETURNING id, titulo, conteudo, criado_em::text`,
      [dados.titulo, dados.conteudo, idAviso, idClin],
    );
    if (!r.rows[0]) {
      throw new NotFoundException('Aviso não encontrado');
    }
    return r.rows[0];
  }

  async removerAvisoClinica(idUsuario: string, idAviso: string): Promise<any> {   // <-- NOVO
    const idClin = await this.idClinica(idUsuario);
    const r = await this.db.query(
      `DELETE FROM aviso
       WHERE id = $1 AND id_clinica = $2
       RETURNING id`,
      [idAviso, idClin],
    );
    if (!r.rows[0]) {
      throw new NotFoundException('Aviso não encontrado');
    }
    return { mensagem: 'Aviso removido' };
  }
}