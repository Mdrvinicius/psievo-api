import { Controller, Get, Post, Body, Query, UseGuards, Request } from '@nestjs/common';
import { AgendamentoService } from './agendamento.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CriarAgendamentoDto } from './dto/criar-agendamento.dto'; 

@Controller('agendamento')
export class AgendamentoController {
  constructor(private readonly agendamentoService: AgendamentoService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PACIENTE')
  @Get('horarios')
  async horarios(
    @Request() req: any,
    @Query('idProfissional') idProfissional: string,
    @Query('data') data: string,
  ) {
    return this.agendamentoService.horariosDisponiveis(req.user.userId, idProfissional, data);
  }


  @UseGuards(JwtAuthGuard, RolesGuard)       // <-- NOVO
  @Roles('PACIENTE')                         // <-- NOVO
  @Post()                                    // <-- NOVO
  async criar(@Request() req: any, @Body() dados: CriarAgendamentoDto) {   // <-- NOVO
    return this.agendamentoService.criar(req.user.userId, dados);   // <-- NOVO
  }
}