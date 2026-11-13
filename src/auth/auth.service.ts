import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class AuthService {
  private readonly saltRounds = 12;

  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async hashSenha(senha: string): Promise<string> {
    return bcrypt.hash(senha, this.saltRounds);
  }

  async verificarSenha(senha: string, hash: string): Promise<boolean> {
    return bcrypt.compare(senha, hash);
  }

  async criarUsuario(email: string, senha: string, papel: string): Promise<any> {
    const senhaHash = await this.hashSenha(senha);

    const sql = `
      INSERT INTO usuario (email, senha_hash, papel)
      VALUES ($1, $2, $3)
      RETURNING id, email, papel, ativo, criado_em
    `;

    const resultado = await this.db.query(sql, [email, senhaHash, papel]);
    return resultado.rows[0];
  }

  async login(email: string, senha: string): Promise<{ token: string }> {
    const sql = `SELECT id, senha_hash, papel, ativo FROM usuario WHERE email = $1`;
    const resultado = await this.db.query(sql, [email]);
    const usuario = resultado.rows[0];

    if (!usuario) {
      throw new UnauthorizedException('Email ou senha inválidos');
    }

    if (!usuario.ativo) {
      throw new UnauthorizedException('Email ou senha inválidos');
    }

    const senhaConfere = await this.verificarSenha(senha, usuario.senha_hash);
    if (!senhaConfere) {
      throw new UnauthorizedException('Email ou senha inválidos');
    }

    const payload = { sub: usuario.id, papel: usuario.papel };
    const token = await this.jwtService.signAsync(payload);

    return { token };
  }

  private gerarCodigo(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

    async cadastrarProfissional(dados: {
    nome: string;
    email: string;
    senha: string;
    cpf: string;
    profissao: string;
    registro: string;
    rqe?: string;
    telefone?: string;
  }): Promise<any> {
    const senhaHash = await this.hashSenha(dados.senha);
    const codigo = this.gerarCodigo();

    const client = await this.db.getClient();

    try {
      await client.query('BEGIN');

      const usuarioSql = `
        INSERT INTO usuario (email, senha_hash, papel)
        VALUES ($1, $2, 'PROFISSIONAL')
        RETURNING id
      `;
      const usuarioResult = await client.query(usuarioSql, [dados.email, senhaHash]);
      const idUsuario = usuarioResult.rows[0].id;

      const profissionalSql = `
        INSERT INTO profissional (id_usuario, codigo, nome, cpf, profissao, registro, rqe, telefone)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING id, codigo, nome, profissao, registro, rqe, telefone
      `;
      const profissionalResult = await client.query(profissionalSql, [
        idUsuario,
        codigo,
        dados.nome,
        dados.cpf,
        dados.profissao,
        dados.registro,
        dados.rqe ?? null,
        dados.telefone ?? null,
      ]);

      await client.query('COMMIT');
      return profissionalResult.rows[0];
    } catch (erro) {
      await client.query('ROLLBACK');
      throw erro;
    } finally {
      client.release();
    }
  }
}