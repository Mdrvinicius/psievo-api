import { Controller, Get, Post, Body, UseGuards, Request } from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { Roles } from './roles.decorator';
import { CadastrarProfissionalDto } from './dto/cadastrar-profissional.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  async login(@Body() dados: { email: string; senha: string }) {
    return this.authService.login(dados.email, dados.senha);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@Request() req: any) {
    return req.user;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('somente-admin')
  async somenteAdmin() {
    return { mensagem: 'Voce e ADMIN e acessou uma rota restrita.' };
  }


    @Post('cadastro/profissional')
  async cadastrarProfissional(@Body() dados: CadastrarProfissionalDto) {   // <-- MUDOU (o DTO no lugar do objeto cru)
    return this.authService.cadastrarProfissional(dados);
  }
}