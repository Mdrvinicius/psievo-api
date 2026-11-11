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
}