import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

@Injectable()
export class EmailService {
  private resend: Resend;
  private readonly remetente = 'onboarding@resend.dev';

  constructor(private readonly config: ConfigService) {
    this.resend = new Resend(this.config.get<string>('RESEND_API_KEY'));
  }

  async enviarRecuperacaoSenha(destinatario: string, link: string): Promise<void> {
    await this.resend.emails.send({
      from: this.remetente,
      to: destinatario,
      subject: 'Recuperação de senha - PsiEvo',
      html: `
        <p>Você solicitou a recuperação da sua senha no PsiEvo.</p>
        <p>Clique no link abaixo para criar uma nova senha:</p>
        <p><a href="${link}">Redefinir minha senha</a></p>
        <p>Se você não solicitou isso, ignore este email.</p>
        <p>Este link expira em 1 hora.</p>
      `,
    });
  }
}