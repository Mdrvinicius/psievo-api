import { Controller, Get, Query, UseGuards, Request, Param, Post, Body, Patch  } from '@nestjs/common';
import { ProntuarioService } from './prontuario.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CriarEvolucaoDto } from './dto/criar-evolucao.dto'; 
import { EditarEvolucaoDto } from './dto/editar-evolucao.dto';


@Controller('prontuarios')
export class ProntuarioController {
  constructor(private readonly prontuarioService: ProntuarioService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Get()
  async listar(
    @Request() req: any,
    @Query('status') status?: string,
    @Query('busca') busca?: string,
  ) {
    return this.prontuarioService.listarProntuarios(req.user.userId, { status, busca });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Get(':idPaciente')                    // <-- NOVO
  async abrir(@Request() req: any, @Param('idPaciente') idPaciente: string) {   // <-- NOVO
    return this.prontuarioService.abrirProntuario(req.user.userId, idPaciente);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         // <-- NOVO
  @Roles('PROFISSIONAL')                       // <-- NOVO
  @Get(':idPaciente/atendimentos')             // <-- NOVO
  async atendimentos(@Request() req: any, @Param('idPaciente') idPaciente: string) {   // <-- NOVO
    return this.prontuarioService.atendimentosSemEvolucao(req.user.userId, idPaciente);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         // <-- NOVO
  @Roles('PROFISSIONAL')                       // <-- NOVO
  @Post(':idPaciente/evolucoes')               // <-- NOVO
  async criarEvolucao(                         // <-- NOVO
    @Request() req: any,                       // <-- NOVO
    @Param('idPaciente') idPaciente: string,   // <-- NOVO
    @Body() dados: CriarEvolucaoDto,            // <-- NOVO
  ) {                                          // <-- NOVO
    return this.prontuarioService.criarEvolucao(req.user.userId, idPaciente, dados);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Patch('evolucoes/:id')                // <-- NOVO
  async editarEvolucao(                  // <-- NOVO
    @Request() req: any,                 // <-- NOVO
    @Param('id') idEvolucao: string,     // <-- NOVO
    @Body() dados: EditarEvolucaoDto,     // <-- NOVO
  ) {                                    // <-- NOVO
    return this.prontuarioService.editarEvolucao(req.user.userId, idEvolucao, dados.conteudo);   // <-- NOVO
  }

}