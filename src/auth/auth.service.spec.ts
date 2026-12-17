import {
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('HASH'),
  compare: jest.fn(),
}));

import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let db: { query: jest.Mock; getClient: jest.Mock };
  let jwt: { signAsync: jest.Mock };
  let email: { enviarRecuperacaoSenha: jest.Mock };
  let config: { get: jest.Mock };
  let service: AuthService;
  let client: { query: jest.Mock; release: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    (bcrypt.hash as jest.Mock).mockResolvedValue('HASH');
    client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
    db = { query: jest.fn(), getClient: jest.fn().mockResolvedValue(client) };
    jwt = { signAsync: jest.fn().mockResolvedValue('token-jwt') };
    email = { enviarRecuperacaoSenha: jest.fn().mockResolvedValue(undefined) };
    config = { get: jest.fn().mockReturnValue('http://front') };
    service = new AuthService(db as any, jwt as any, email as any, config as any);
  });

  describe('hashSenha / verificarSenha', () => {
    it('hashSenha usa o bcrypt com 12 rounds', async () => {
      const h = await service.hashSenha('senha');
      expect(bcrypt.hash).toHaveBeenCalledWith('senha', 12);
      expect(h).toBe('HASH');
    });
    it('verificarSenha delega para bcrypt.compare', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      await expect(service.verificarSenha('a', 'b')).resolves.toBe(true);
    });
  });

  describe('criarUsuario', () => {
    it('insere o usuario e devolve a linha criada', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'u1', email: 'a@a.com', papel: 'PACIENTE' }] });
      const r = await service.criarUsuario('a@a.com', 'senha', 'PACIENTE');
      expect(r.id).toBe('u1');
      expect(db.query.mock.calls[0][1]).toEqual(['a@a.com', 'HASH', 'PACIENTE']);
    });
  });

  describe('login', () => {
    it('Unauthorized quando o email nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.login('a@a.com', 's')).rejects.toBeInstanceOf(UnauthorizedException);
    });
    it('Unauthorized quando o usuario esta inativo', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'u1', senha_hash: 'h', papel: 'PACIENTE', ativo: false }] });
      await expect(service.login('a@a.com', 's')).rejects.toBeInstanceOf(UnauthorizedException);
    });
    it('Unauthorized quando a senha nao confere', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'u1', senha_hash: 'h', papel: 'PACIENTE', ativo: true }] });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      await expect(service.login('a@a.com', 's')).rejects.toBeInstanceOf(UnauthorizedException);
    });
    it('devolve o token quando tudo confere', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 'u1', senha_hash: 'h', papel: 'PACIENTE', ativo: true }] });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      const r = await service.login('a@a.com', 's');
      expect(r).toEqual({ token: 'token-jwt' });
      expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 'u1', papel: 'PACIENTE' });
    });
  });

  describe('gerarCodigoUnico (privado)', () => {
    it('rejeita tabela nao permitida', async () => {
      await expect((service as any).gerarCodigoUnico('hackers')).rejects.toThrow('Tabela inválida');
    });
    it('tenta de novo quando o codigo ja existe e retorna um livre', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ '?column?': 1 }] }) // colisao
        .mockResolvedValueOnce({ rows: [] }); // livre
      const codigo = await (service as any).gerarCodigoUnico('paciente');
      expect(typeof codigo).toBe('string');
      expect(db.query).toHaveBeenCalledTimes(2);
    });
    it('desiste depois de 10 tentativas', async () => {
      db.query.mockResolvedValue({ rows: [{ '?column?': 1 }] });
      await expect((service as any).gerarCodigoUnico('clinica')).rejects.toThrow('Não foi possível gerar um código único');
    });
  });

  describe('tratarErroBanco (privado)', () => {
    it.each([
      ['email', 'Este email já está cadastrado'],
      ['cpf', 'Este CPF já está cadastrado'],
      ['cnpj', 'Este CNPJ já está cadastrado'],
      ['qualquer_outra', 'Já existe um registro com esses dados'],
    ])('23505 na constraint %s vira Conflict', (constraint, msg) => {
      const r = (service as any).tratarErroBanco({ code: '23505', constraint });
      expect(r).toBeInstanceOf(ConflictException);
      expect(r.message).toBe(msg);
    });
    it('erro sem code 23505 e repassado como esta', () => {
      const original = new Error('outro');
      expect((service as any).tratarErroBanco(original)).toBe(original);
    });
  });

  describe('cadastrarProfissional', () => {
    it('cria usuario e profissional em transacao', async () => {
      db.query.mockResolvedValueOnce({ rows: [] }); // codigo unico
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 'u1' }] }) // INSERT usuario
        .mockResolvedValueOnce({ rows: [{ id: 'prof1', codigo: '123456', nome: 'Prof' }] }) // INSERT profissional
        .mockResolvedValueOnce({}); // COMMIT
      const r = await service.cadastrarProfissional({ nome: 'Prof', email: 'p@p.com', senha: 'senha1234', cpf: '529', profissao: 'PSICOLOGO', registro: 'CRP' });
      expect(r.id).toBe('prof1');
      expect(client.query).toHaveBeenCalledWith('COMMIT');
      expect(client.release).toHaveBeenCalled();
    });
    it('ROLLBACK e Conflict quando o email ja existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockRejectedValueOnce({ code: '23505', constraint: 'usuario_email_key' });
      await expect(
        service.cadastrarProfissional({ nome: 'P', email: 'p@p.com', senha: 'senha1234', cpf: 'x', profissao: 'PSICOLOGO', registro: 'CRP' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  describe('cadastrarPaciente', () => {
    it('cria usuario e paciente em transacao', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      client.query
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({ rows: [{ id: 'u1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'pac1', codigo: '654321', nome: 'Pac' }] })
        .mockResolvedValueOnce({});
      const r = await service.cadastrarPaciente({ nome: 'Pac', email: 'a@a.com', senha: 'senha1234', cpf: '529', data_nascimento: '2000-01-01', telefone: '81' });
      expect(r.id).toBe('pac1');
    });
    it('ROLLBACK quando o CPF ja existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      client.query.mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23505', constraint: 'paciente_cpf_key' });
      await expect(
        service.cadastrarPaciente({ nome: 'Pac', email: 'a@a.com', senha: 'senha1234', cpf: '529', data_nascimento: '2000-01-01', telefone: '81' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  describe('cadastrarClinica', () => {
    it('cria clinica, usuario admin e administrador', async () => {
      db.query.mockResolvedValueOnce({ rows: [] }); // codigo
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 'cli1' }] }) // INSERT clinica
        .mockResolvedValueOnce({ rows: [{ id: 'u1' }] }) // INSERT usuario
        .mockResolvedValueOnce({ rows: [{ id: 'adm1', nome: 'Admin' }] }) // INSERT administrador
        .mockResolvedValueOnce({}); // COMMIT
      const r = await service.cadastrarClinica({ nome: 'Admin', email: 'c@c.com', senha: 'senha1234', nomeClinica: 'Clinica X', cnpj: '112' });
      expect(r.id_clinica).toBe('cli1');
      expect(r.administrador.id).toBe('adm1');
    });
    it('ROLLBACK quando o CNPJ ja existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      client.query.mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23505', constraint: 'clinica_cnpj_key' });
      await expect(
        service.cadastrarClinica({ nome: 'Admin', email: 'c@c.com', senha: 'senha1234', nomeClinica: 'Clinica X', cnpj: '112' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  describe('solicitarRecuperacao', () => {
    it('encerra em silencio quando o email nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await service.solicitarRecuperacao('nao@existe.com');
      expect(email.enviarRecuperacaoSenha).not.toHaveBeenCalled();
    });
    it('gera token, grava o hash e envia o email com o link', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ id: 'u1' }] }) // usuario
        .mockResolvedValueOnce({ rows: [] }); // insert token
      await service.solicitarRecuperacao('a@a.com');
      expect(db.query.mock.calls[1][0]).toContain('token_recuperacao');
      expect(email.enviarRecuperacaoSenha).toHaveBeenCalledWith('a@a.com', expect.stringContaining('http://front/trocar-senha?token='));
    });
  });

  describe('trocarSenha', () => {
    it('BadRequest quando o token e invalido/expirado', async () => {
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [] }); // select token
      await expect(service.trocarSenha('tok', 'novaSenha1')).rejects.toBeInstanceOf(BadRequestException);
      expect(client.query).toHaveBeenCalledWith('ROLLBACK');
      expect(client.release).toHaveBeenCalled();
    });
    it('troca a senha e marca o token como usado', async () => {
      client.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 'tk1', id_usuario: 'u1' }] }) // select token
        .mockResolvedValueOnce({}) // UPDATE usuario
        .mockResolvedValueOnce({}) // UPDATE token
        .mockResolvedValueOnce({}); // COMMIT
      await service.trocarSenha('tok', 'novaSenha1');
      expect(client.query).toHaveBeenCalledWith('COMMIT');
    });
  });

  describe('buscarMeusDados', () => {
    it('NotFound quando o usuario nao existe', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.buscarMeusDados('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('NotFound quando o perfil nao existe', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ papel: 'PACIENTE', email: 'a@a.com' }] })
        .mockResolvedValueOnce({ rows: [] });
      await expect(service.buscarMeusDados('u1')).rejects.toBeInstanceOf(NotFoundException);
    });
    it('paciente: devolve dados do perfil', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ papel: 'PACIENTE', email: 'a@a.com' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'pac1', nome: 'Pac' }] });
      const r = await service.buscarMeusDados('u1');
      expect(r).toMatchObject({ id: 'pac1', nome: 'Pac', papel: 'PACIENTE', profissao: null, nomeClinica: null });
    });
    it('profissional: inclui a profissao', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ papel: 'PROFISSIONAL', email: 'p@p.com' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'prof1', nome: 'Prof', profissao: 'PSICOLOGO' }] });
      const r = await service.buscarMeusDados('u1');
      expect(r.profissao).toBe('PSICOLOGO');
    });
    it('admin: busca tambem o nome da clinica', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ papel: 'ADMIN', email: 'c@c.com' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'adm1', nome: 'Admin' }] })
        .mockResolvedValueOnce({ rows: [{ nome: 'Clinica X' }] });
      const r = await service.buscarMeusDados('u1');
      expect(r.nomeClinica).toBe('Clinica X');
    });
    it('admin sem clinica vinculada devolve nomeClinica null', async () => {
      db.query
        .mockResolvedValueOnce({ rows: [{ papel: 'ADMIN', email: 'c@c.com' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'adm1', nome: 'Admin' }] })
        .mockResolvedValueOnce({ rows: [] });
      const r = await service.buscarMeusDados('u1');
      expect(r.nomeClinica).toBeNull();
    });
  });
});
