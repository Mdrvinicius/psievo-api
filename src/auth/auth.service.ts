import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';
import { ConfigService } from '@nestjs/config';
import { EmailService } from '../email/email.service';

@Injectable()
export class AuthService {
  private readonly saltRounds = 12;

  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
  ) {}

  async hashSenha(senha: string): Promise<string> {
    return bcrypt.hash(senha, this.saltRounds);
  }

  async verificarSenha(senha: string, hash: string): Promise<boolean> {
    return bcrypt.compare(senha, hash);
  }

  async criarUsuario(
    email: string,
    senha: string,
    papel: string,
  ): Promise<any> {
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

  private async gerarCodigoUnico(tabela: string): Promise<string> {
    // <-- NOVO (método inteiro)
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

  private tratarErroBanco(erro: any): any {
    // <-- NOVO (metodo inteiro)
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
      const usuarioResult = await client.query(usuarioSql, [
        dados.email,
        senhaHash,
      ]);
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
      throw this.tratarErroBanco(erro); // <-- MUDOU     // <-- MUDOU (antes era "throw erro")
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
      const usuarioResult = await client.query(usuarioSql, [
        dados.email,
        senhaHash,
      ]);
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
      const usuarioResult = await client.query(usuarioSql, [
        dados.email,
        senhaHash,
      ]);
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

  async solicitarRecuperacao(email: string): Promise<void> {
    // 1. procura o usuário pelo email
    const usuarioResult = await this.db.query(
      `SELECT id FROM usuario WHERE email = $1`,
      [email],
    );
    const usuario = usuarioResult.rows[0];

    // 2. se não existe, encerra em silêncio (a resposta genérica fica no controller)
    if (!usuario) {
      return;
    }

    // 3. gera o token PURO (vai no link) e o HASH (vai no banco)
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    // 4. validade de 1 hora
    const expiraEm = new Date(Date.now() + 60 * 60 * 1000);

    // 5. guarda o HASH no banco
    await this.db.query(
      `INSERT INTO token_recuperacao (id_usuario, token_hash, expira_em)
       VALUES ($1, $2, $3)`,
      [usuario.id, tokenHash, expiraEm],
    );

    // 6. monta o link com o token PURO e envia o e-mail
    const frontUrl = this.config.get<string>('FRONTEND_URL');
    const link = `${frontUrl}/trocar-senha?token=${token}`;
    await this.emailService.enviarRecuperacaoSenha(email, link);
  }

  async trocarSenha(token: string, novaSenha: string): Promise<void> {
    // 1. hasheia o token recebido (pra comparar com o hash guardado)
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const client = await this.db.getClient();

    try {
      await client.query('BEGIN');

      // 2. busca um token válido: hash igual, não usado, não expirado
      const tokenSql = `
        SELECT id, id_usuario
        FROM token_recuperacao
        WHERE token_hash = $1
          AND usado = false
          AND expira_em > now()
      `;
      const tokenResult = await client.query(tokenSql, [tokenHash]);
      const registro = tokenResult.rows[0];

      // 3. não achou (ou inválido/expirado/usado) -> erro
      if (!registro) {
        throw new BadRequestException(
          'Link de recuperação inválido ou expirado',
        );
      }

      // 4. hasheia a nova senha e atualiza o usuário
      const senhaHash = await this.hashSenha(novaSenha);
      await client.query(`UPDATE usuario SET senha_hash = $1 WHERE id = $2`, [
        senhaHash,
        registro.id_usuario,
      ]);

      // 5. marca o token como usado (uso único)
      await client.query(
        `UPDATE token_recuperacao SET usado = true WHERE id = $1`,
        [registro.id],
      );

      await client.query('COMMIT');
    } catch (erro) {
      await client.query('ROLLBACK');
      throw erro;
    } finally {
      client.release();
    }
  }

  async buscarMeusDados(idUsuario: string): Promise<any> {
    // 1. pega o papel e o email da tabela usuario
    const usuarioResult = await this.db.query(
      `SELECT papel, email FROM usuario WHERE id = $1`,
      [idUsuario],
    );
    const usuario = usuarioResult.rows[0];
    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    // 2. escolhe a tabela de perfil conforme o papel
    let tabelaPerfil: string;
    if (usuario.papel === 'PACIENTE') {
      tabelaPerfil = 'paciente';
    } else if (usuario.papel === 'PROFISSIONAL') {
      tabelaPerfil = 'profissional';
    } else {
      tabelaPerfil = 'administrador';
    }

    // 3. busca o nome na tabela de perfil certa
    const colunas =
      usuario.papel === 'PROFISSIONAL' ? 'id, nome, profissao' : 'id, nome'; // <-- MUDOU
    const perfilResult = await this.db.query(
      `SELECT ${colunas} FROM ${tabelaPerfil} WHERE id_usuario = $1`, // <-- MUDOU (usa ${colunas})
      [idUsuario],
    );
    const perfil = perfilResult.rows[0];
    if (!perfil) {
      throw new NotFoundException('Perfil não encontrado');
    }

        // busca o nome da clinica, so para ADMIN
    let nomeClinica: string | null = null;                              // <-- NOVO
    if (usuario.papel === 'ADMIN') {                                    // <-- NOVO
      const clinicaResult = await this.db.query(                        // <-- NOVO
        `SELECT c.nome
         FROM clinica c
         JOIN administrador a ON a.id_clinica = c.id
         WHERE a.id_usuario = $1`,
        [idUsuario],
      );
      nomeClinica = clinicaResult.rows[0]?.nome ?? null;                // <-- NOVO
    }

    // 4. monta a resposta com os dados que o front precisa
    return {
      id: perfil.id,
      nome: perfil.nome,
      email: usuario.email,
      papel: usuario.papel,
      profissao: perfil.profissao ?? null,
      nomeClinica: nomeClinica,     
    };
  }
}
