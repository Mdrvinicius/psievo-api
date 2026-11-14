import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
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

    private async gerarCodigoUnico(tabela: string): Promise<string> {     // <-- NOVO (método inteiro)
    const tabelasPermitidas = ['profissional', 'paciente', 'clinica'];
    if (!tabelasPermitidas.includes(tabela)) {
      throw new Error('Tabela inválida para geração de código');
    }

    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const codigo = this.gerarCodigo();
      const resultado = await this.db.query(
        `SELECT 1 FROM ${tabela} WHERE codigo = $1`,
        [codigo],
      );
      if (resultado.rows.length === 0) {
        return codigo;
      }
    }

    throw new Error('Não foi possível gerar um código único');
  }

    private tratarErroBanco(erro: any): any {        // <-- NOVO (metodo inteiro)
    if (erro?.code === '23505') {
      const constraint: string = erro.constraint ?? '';

      if (constraint.includes('email')) {
        return new ConflictException('Este email já está cadastrado');
      }
      if (constraint.includes('cpf')) {
        return new ConflictException('Este CPF já está cadastrado');
      }
      if (constraint.includes('cnpj')) {
        return new ConflictException('Este CNPJ já está cadastrado');
      }
      return new ConflictException('Já existe um registro com esses dados');
    }
    return erro;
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
    const codigo = await this.gerarCodigoUnico('profissional');     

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
      throw this.tratarErroBanco(erro);     // <-- MUDOU     // <-- MUDOU (antes era "throw erro")
    } finally {
      client.release();
    }
  }

    async cadastrarPaciente(dados: {
    nome: string;
    email: string;
    senha: string;
    cpf: string;
    data_nascimento: string;
    telefone: string;
  }): Promise<any> {
    const senhaHash = await this.hashSenha(dados.senha);
    const codigo = await this.gerarCodigoUnico('paciente');         

    const client = await this.db.getClient();

    try {
      await client.query('BEGIN');

      const usuarioSql = `
        INSERT INTO usuario (email, senha_hash, papel)
        VALUES ($1, $2, 'PACIENTE')
        RETURNING id
      `;
      const usuarioResult = await client.query(usuarioSql, [dados.email, senhaHash]);
      const idUsuario = usuarioResult.rows[0].id;

      const pacienteSql = `
        INSERT INTO paciente (id_usuario, codigo, nome, cpf, data_nascimento, telefone)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, codigo, nome, data_nascimento, telefone, tipo
      `;
      const pacienteResult = await client.query(pacienteSql, [
        idUsuario,
        codigo,
        dados.nome,
        dados.cpf,
        dados.data_nascimento,
        dados.telefone,
      ]);

      await client.query('COMMIT');
      return pacienteResult.rows[0];
    } catch (erro) {
      await client.query('ROLLBACK');
      throw this.tratarErroBanco(erro);
    } finally {
      client.release();
    }
  }


    async cadastrarClinica(dados: {
    nome: string;
    email: string;
    senha: string;
    nomeClinica: string;
    cnpj: string;
    telefoneClinica?: string;
  }): Promise<any> {
    const senhaHash = await this.hashSenha(dados.senha);
    const codigoClinica = await this.gerarCodigoUnico('clinica');   

    const client = await this.db.getClient();

    try {
      await client.query('BEGIN');

      // 1) cria a CLINICA -> pega o id dela
      const clinicaSql = `
        INSERT INTO clinica (codigo, nome, cnpj, telefone)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `;
      const clinicaResult = await client.query(clinicaSql, [
        codigoClinica,
        dados.nomeClinica,
        dados.cnpj,
        dados.telefoneClinica ?? null,
      ]);
      const idClinica = clinicaResult.rows[0].id;

      // 2) cria o USUARIO (papel ADMIN) -> pega o id dele
      const usuarioSql = `
        INSERT INTO usuario (email, senha_hash, papel)
        VALUES ($1, $2, 'ADMIN')
        RETURNING id
      `;
      const usuarioResult = await client.query(usuarioSql, [dados.email, senhaHash]);
      const idUsuario = usuarioResult.rows[0].id;

      // 3) cria o ADMINISTRADOR -> liga usuario + clinica
      const adminSql = `
        INSERT INTO administrador (id_usuario, id_clinica, nome)
        VALUES ($1, $2, $3)
        RETURNING id, nome
      `;
      const adminResult = await client.query(adminSql, [
        idUsuario,
        idClinica,
        dados.nome,
      ]);

      await client.query('COMMIT');
      return {
        administrador: adminResult.rows[0],
        id_clinica: idClinica,
        codigo_clinica: codigoClinica,
      };
    } catch (erro) {
      await client.query('ROLLBACK');
      throw this.tratarErroBanco(erro);
    } finally {
      client.release();
    }
  }

}