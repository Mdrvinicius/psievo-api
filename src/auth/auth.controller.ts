import { Controller, Get, Post, Body } from '@nestjs/common';  // <-- MUDOU (entraram "Post" e "Body")
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('hash-test')
  async hashTest(): Promise<string> {
    return this.authService.hashSenha('senha-teste-123');
  }

  @Get('compare-test')
  async compareTest(): Promise<object> {
    const hash = await this.authService.hashSenha('senha-teste-123');
    const certa = await this.authService.verificarSenha('senha-teste-123', hash);
    const errada = await this.authService.verificarSenha('senha-errada', hash);
    return { certa, errada };
  }

  @Get('criar-teste')
  async criarTeste(): Promise<any> {
    return this.authService.criarUsuario('teste@psievo.com', 'senha-teste-123', 'ADMIN');
  }

  @Post('login')                                                    // <-- NOVO (rota inteira)
  async login(@Body() dados: { email: string; senha: string }) {    // <-- NOVO
    return this.authService.login(dados.email, dados.senha);        // <-- NOVO
  }
}