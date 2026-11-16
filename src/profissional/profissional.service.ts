import { Injectable } from '@nestjs/common';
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
}