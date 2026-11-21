import { Controller, Get, Post, Body, UseGuards, Request } from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { Roles } from './roles.decorator';
import { CadastrarProfissionalDto } from './dto/cadastrar-profissional.dto';
import { CadastrarPacienteDto } from './dto/cadastrar-paciente.dto';
import { CadastrarClinicaDto } from './dto/cadastrar-clinica.dto'; 
import { EmailService } from '../email/email.service';
import { RecuperarSenhaDto } from './dto/recuperar-senha.dto';
import { TrocarSenhaDto } from './dto/trocar-senha.dto';


@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService,
              private readonly emailService: EmailService,
  ) {}

  @Post('login')
  async login(@Body() dados: { email: string; senha: string }) {
    return this.authService.login(dados.email, dados.senha);
  }

    @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@Request() req: any) {
    return this.authService.buscarMeusDados(req.user.userId);   // <-- MUDOU (antes era "return req.user")
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('somente-admin')
  async somenteAdmin() {
    return { mensagem: 'Voce e ADMIN e acessou uma rota restrita.' };
  }


    @Post('cadastro/profissional')
  async cadastrarProfissional(@Body() dados: CadastrarProfissionalDto) {   
    return this.authService.cadastrarProfissional(dados);
  }

  @Post('cadastro/paciente')
  async cadastrarPaciente(@Body() dados: CadastrarPacienteDto) {
    return this.authService.cadastrarPaciente(dados);
  }

  @Post('cadastro/clinica')                                       
  async cadastrarClinica(@Body() dados: CadastrarClinicaDto) {    
    return this.authService.cadastrarClinica(dados);              
  }

  @Post('recuperar-senha')                                        // <-- NOVO (rota inteira)
  async recuperarSenha(@Body() dados: RecuperarSenhaDto) {        // <-- NOVO
    await this.authService.solicitarRecuperacao(dados.email);     // <-- NOVO
    return {                                                      // <-- NOVO
      mensagem: 'Se este email estiver cadastrado, enviaremos um link de recuperação.',
    };
  }

  @Post('trocar-senha')                                     // <-- NOVO (rota inteira)
  async trocarSenha(@Body() dados: TrocarSenhaDto) {        // <-- NOVO
    await this.authService.trocarSenha(dados.token, dados.novaSenha);   // <-- NOVO
    return { mensagem: 'Senha alterada com sucesso' };      // <-- NOVO
  }

  @Get('email-teste')                                    
  async emailTeste() {                                 
    await this.emailService.enviarRecuperacaoSenha(     
      'mdrvinicius044@gmail.com',                        
      'http://localhost:5173/trocar-senha?token=teste123',
    );
    return { mensagem: 'Email enviado' };               
  }
}