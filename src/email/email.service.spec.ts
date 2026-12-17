// mocka o SDK do Resend ANTES de importar o service (nao carrega o modulo real nem envia e-mail)
jest.mock('resend', () => ({
  Resend: class {
    emails = { send: jest.fn().mockResolvedValue({ id: 'email-fake' }) };
    constructor(_apiKey?: string) {}
  },
}));

import { EmailService } from './email.service';

describe('EmailService', () => {
  it('envia o e-mail de recuperacao com destinatario, assunto e link corretos', async () => {
    const config = { get: jest.fn().mockReturnValue('fake-api-key') };
    const service = new EmailService(config as any);

    await service.enviarRecuperacaoSenha('user@exemplo.com', 'https://psievo/trocar-senha?token=abc');

    const send = (service as any).resend.emails.send;
    expect(send).toHaveBeenCalledTimes(1);
    const arg = send.mock.calls[0][0];
    expect(arg.to).toBe('user@exemplo.com');
    expect(arg.subject).toContain('Recupera');
    expect(arg.html).toContain('https://psievo/trocar-senha?token=abc');
  });
});
