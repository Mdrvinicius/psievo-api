import { Controller, Get, UseGuards, Request, Patch, Body, Post } from '@nestjs/common'; 
import { JwtAuthGuard } from '../auth/jwt-auth.guard'; 
import { ContaService } from './conta.service';
import { AtualizarContaDto } from './dto/atualizar-conta.dto';
import { TrocarSenhaLogadoDto } from './dto/trocar-senha-logado.dto';

@Controller('conta')
export class ContaController {
  constructor(private readonly contaService: ContaService) {}

  @UseGuards(JwtAuthGuard)
  @Get() 
  async meuPerfil(@Request() req: any) { 
    return this.contaService.buscarPerfilCompleto(req.user.userId); 
  }

    @UseGuards(JwtAuthGuard) 
  @Patch() 
  async atualizar(@Request() req: any, @Body() dados: AtualizarContaDto) { 
    return this.contaService.atualizarPerfil(req.user.userId, dados); 
  }

   @UseGuards(JwtAuthGuard) // <-- NOVO
  @Post('trocar-senha') // <-- NOVO (responde em POST /conta/trocar-senha)
  async trocarSenha(@Request() req: any, @Body() dados: TrocarSenhaLogadoDto) { // <-- NOVO
    await this.contaService.trocarSenhaLogado(req.user.userId, dados); // <-- NOVO
    return { mensagem: 'Senha alterada com sucesso' }; // <-- NOVO
  }
}