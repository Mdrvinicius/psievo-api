import { Injectable, NotFoundException, ConflictException, UnauthorizedException } from '@nestjs/common'; // <-- MUDOU (adicionado NotFoundException)
import { DatabaseService } from '../database/database.service';
import { AtualizarContaDto } from './dto/atualizar-conta.dto';
import * as bcrypt from 'bcryptjs';
import { TrocarSenhaLogadoDto } from './dto/trocar-senha-logado.dto';

@Injectable()
export class ContaService {
  constructor(private readonly db: DatabaseService) {}
   private readonly saltRounds = 12;
  

  async buscarPerfilCompleto(idUsuario: string) { // <-- NOVO (método inteiro)
    // 1. papel + e-mail de login (tabela base de todos)
    const usuarioResult = await this.db.query(
      `SELECT papel, email FROM usuario WHERE id = $1`,
      [idUsuario],
    );
    const usuario = usuarioResult.rows[0];
    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    // 2. busca os campos na tabela de perfil conforme o papel
    if (usuario.papel === 'PACIENTE') {
      const r = await this.db.query(
        `SELECT nome, cpf, data_nascimento, telefone
         FROM paciente WHERE id_usuario = $1`,
        [idUsuario],
      );
      const p = r.rows[0];
      if (!p) throw new NotFoundException('Perfil não encontrado');
      return {
        papel: usuario.papel,
        nome: p.nome,
        email: usuario.email,
        cpf: p.cpf,
        dataNascimento: p.data_nascimento,
        telefone: p.telefone,
      };
    }

    if (usuario.papel === 'PROFISSIONAL') {
      const r = await this.db.query(
        `SELECT nome, cpf, profissao, registro, rqe, telefone
         FROM profissional WHERE id_usuario = $1`,
        [idUsuario],
      );
      const p = r.rows[0];
      if (!p) throw new NotFoundException('Perfil não encontrado');
      return {
        papel: usuario.papel,
        nome: p.nome,
        email: usuario.email,
        cpf: p.cpf,
        profissao: p.profissao,
        registro: p.registro,
        rqe: p.rqe,
        telefone: p.telefone,
      };
    }

    // ADMIN -> dados da clínica (join administrador + clinica)
    const r = await this.db.query(
      `SELECT c.id AS id_clinica, c.nome AS nome_clinica, c.cnpj,
              c.telefone, c.email, a.nome AS nome_admin
       FROM administrador a
       JOIN clinica c ON c.id = a.id_clinica
       WHERE a.id_usuario = $1`,
      [idUsuario],
    );
    const p = r.rows[0];
    if (!p) throw new NotFoundException('Perfil não encontrado');
    return {
      papel: usuario.papel,
      idClinica: p.id_clinica,
      nomeClinica: p.nome_clinica,
      cnpj: p.cnpj,
      telefone: p.telefone,
      emailContato: p.email,
      nomeAdmin: p.nome_admin,
      emailLogin: usuario.email,
    };
  }

    async atualizarPerfil(idUsuario: string, dados: AtualizarContaDto) { // <-- NOVO (método inteiro)
    const usuarioResult = await this.db.query(
      `SELECT papel FROM usuario WHERE id = $1`,
      [idUsuario],
    );
    const usuario = usuarioResult.rows[0];
    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    const client = await this.db.getClient();
    try {
      await client.query('BEGIN');

      if (usuario.papel === 'PACIENTE') {
        await client.query(
          `UPDATE paciente
             SET nome = COALESCE($1, nome),
                 telefone = COALESCE($2, telefone),
                 data_nascimento = COALESCE($3, data_nascimento)
           WHERE id_usuario = $4`,
          [dados.nome ?? null, dados.telefone ?? null, dados.dataNascimento ?? null, idUsuario],
        );
        await client.query(
          `UPDATE usuario SET email = COALESCE($1, email) WHERE id = $2`,
          [dados.email ?? null, idUsuario],
        );
      } else if (usuario.papel === 'PROFISSIONAL') {
        await client.query(
          `UPDATE profissional
             SET nome = COALESCE($1, nome),
                 telefone = COALESCE($2, telefone),
                 registro = COALESCE($3, registro)
           WHERE id_usuario = $4`,
          [dados.nome ?? null, dados.telefone ?? null, dados.registro ?? null, idUsuario],
        );
        await client.query(
          `UPDATE usuario SET email = COALESCE($1, email) WHERE id = $2`,
          [dados.email ?? null, idUsuario],
        );
      } else {
        // ADMIN -> atualiza a clínica dele
        await client.query(
          `UPDATE clinica
             SET nome = COALESCE($1, nome),
                 telefone = COALESCE($2, telefone),
                 cnpj = COALESCE($3, cnpj),
                 email = COALESCE($4, email)
           WHERE id = (SELECT id_clinica FROM administrador WHERE id_usuario = $5)`,
          [dados.nomeClinica ?? null, dados.telefone ?? null, dados.cnpj ?? null, dados.emailContato ?? null, idUsuario],
        );
      }

      await client.query('COMMIT');
    } catch (erro) {
      await client.query('ROLLBACK');
      throw this.tratarErroBanco(erro);
    } finally {
      client.release();
    }

    return this.buscarPerfilCompleto(idUsuario);
  }

  private tratarErroBanco(erro: any) { // <-- NOVO (método inteiro)
    if (erro?.code === '23505') {
      const constraint: string = erro.constraint ?? '';
      if (constraint.includes('email')) {
        return new ConflictException('Este email já está cadastrado');
      }
      if (constraint.includes('cnpj')) {
        return new ConflictException('Este CNPJ já está cadastrado');
      }
      if (constraint.includes('cpf')) {
        return new ConflictException('Este CPF já está cadastrado');
      }
      return new ConflictException('Já existe um registro com esses dados');
    }
    return erro;
  }

    async trocarSenhaLogado(idUsuario: string, dados: TrocarSenhaLogadoDto) { // <-- NOVO (método inteiro)
    // 1. pega o hash atual do usuário
    const r = await this.db.query(
      `SELECT senha_hash FROM usuario WHERE id = $1`,
      [idUsuario],
    );
    const usuario = r.rows[0];
    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    // 2. confere se a "senha atual" digitada bate com o hash guardado
    const confere = await bcrypt.compare(dados.senhaAtual, usuario.senha_hash);
    if (!confere) {
      throw new UnauthorizedException('Senha atual incorreta');
    }

    // 3. gera o hash da nova senha e salva
    const novoHash = await bcrypt.hash(dados.novaSenha, this.saltRounds);
    await this.db.query(
      `UPDATE usuario SET senha_hash = $1 WHERE id = $2`,
      [novoHash, idUsuario],
    );
  }

  
}