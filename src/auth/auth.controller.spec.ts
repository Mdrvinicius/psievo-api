import { AuthController } from './auth.controller';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: any;
  let emailService: any;
  const req = { user: { userId: 'u1', papel: 'PACIENTE' } };

  beforeEach(() => {
    authService = {
      login: jest.fn().mockResolvedValue('token'),
      buscarMeusDados: jest.fn().mockResolvedValue('meus-dados'),
      cadastrarProfissional: jest.fn().mockResolvedValue('prof'),
      cadastrarPaciente: jest.fn().mockResolvedValue('pac'),
      cadastrarClinica: jest.fn().mockResolvedValue('cli'),
      solicitarRecuperacao: jest.fn().mockResolvedValue(undefined),
      trocarSenha: jest.fn().mockResolvedValue(undefined),
    };
    emailService = { enviarRecuperacaoSenha: jest.fn().mockResolvedValue(undefined) };
    controller = new AuthController(authService, emailService);
  });

  it('login delega email e senha', async () => {
    await expect(controller.login({ email: 'a@a.com', senha: '123' })).resolves.toBe('token');
    expect(authService.login).toHaveBeenCalledWith('a@a.com', '123');
  });

  it('me delega o userId do token', async () => {
    await expect(controller.me(req)).resolves.toBe('meus-dados');
    expect(authService.buscarMeusDados).toHaveBeenCalledWith('u1');
  });

  it('somenteAdmin retorna a mensagem da rota restrita', async () => {
    await expect(controller.somenteAdmin()).resolves.toEqual({
      mensagem: 'Voce e ADMIN e acessou uma rota restrita.',
    });
  });

  it('cadastrarProfissional delega', async () => {
    await controller.cadastrarProfissional({ cpf: 'x' } as any);
    expect(authService.cadastrarProfissional).toHaveBeenCalledWith({ cpf: 'x' });
  });

  it('cadastrarPaciente delega', async () => {
    await controller.cadastrarPaciente({ cpf: 'x' } as any);
    expect(authService.cadastrarPaciente).toHaveBeenCalledWith({ cpf: 'x' });
  });

  it('cadastrarClinica delega', async () => {
    await controller.cadastrarClinica({ cnpj: 'x' } as any);
    expect(authService.cadastrarClinica).toHaveBeenCalledWith({ cnpj: 'x' });
  });

  it('recuperarSenha chama o service e devolve mensagem neutra', async () => {
    const r = await controller.recuperarSenha({ email: 'a@a.com' } as any);
    expect(authService.solicitarRecuperacao).toHaveBeenCalledWith('a@a.com');
    expect(r.mensagem).toContain('recuperação');
  });

  it('trocarSenha chama o service e confirma sucesso', async () => {
    const r = await controller.trocarSenha({ token: 't', novaSenha: 'senha1234' } as any);
    expect(authService.trocarSenha).toHaveBeenCalledWith('t', 'senha1234');
    expect(r).toEqual({ mensagem: 'Senha alterada com sucesso' });
  });

  it('emailTeste dispara o envio e confirma', async () => {
    const r = await controller.emailTeste();
    expect(emailService.enviarRecuperacaoSenha).toHaveBeenCalled();
    expect(r).toEqual({ mensagem: 'Email enviado' });
  });
});
