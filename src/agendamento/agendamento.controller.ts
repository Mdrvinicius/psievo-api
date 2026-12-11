import { Controller, Get, Post, Body, Query, Param, Patch, UseGuards, Request } from '@nestjs/common';
import { AgendamentoService } from './agendamento.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CriarAgendamentoDto } from './dto/criar-agendamento.dto';
import { ResponderAgendamentoDto } from './dto/responder-agendamento.dto';
import { ReagendarAgendamentoDto } from './dto/reagendar-agendamento.dto';
import { ResponderSolicitacaoDto } from './dto/responder-solicitacao.dto';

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
    @Query('idClinica') idClinica?: string,   // <-- NOVO (opcional: so vem quando for pela clinica)
  ) {
    return this.agendamentoService.horariosDisponiveis(
      req.user.userId,
      idProfissional,
      data,
      idClinica || null,   // <-- MUDOU (antes passava so 3 args; agora manda o contexto)
    );
  }


  @UseGuards(JwtAuthGuard, RolesGuard)       // <-- NOVO
  @Roles('PACIENTE')                         // <-- NOVO
  @Post()                                    // <-- NOVO
  async criar(@Request() req: any, @Body() dados: CriarAgendamentoDto) {   // <-- NOVO
    return this.agendamentoService.criar(req.user.userId, dados);   // <-- NOVO
  }

  @UseGuards(JwtAuthGuard, RolesGuard)                     // <-- NOVO
  @Roles('PROFISSIONAL')                                   // <-- NOVO
  @Patch(':id/responder')                                 // <-- NOVO
  async responder(                                        // <-- NOVO
    @Request() req: any,                                  // <-- NOVO
    @Param('id') idAgendamento: string,                   // <-- NOVO
    @Body() dados: ResponderAgendamentoDto,               // <-- NOVO
  ) {                                                      // <-- NOVO
    return this.agendamentoService.responder(             // <-- NOVO
      req.user.userId,                                    // <-- NOVO
      idAgendamento,                                      // <-- NOVO
      dados.acao,                                         // <-- NOVO
    );                                                     // <-- NOVO
  }

  @UseGuards(JwtAuthGuard, RolesGuard)       // <-- NOVO
  @Roles('PROFISSIONAL')                     // <-- NOVO
  @Get('pendentes')                          // <-- NOVO
  async pendentes(@Request() req: any) {     // <-- NOVO
    return this.agendamentoService.pendentes(req.user.userId);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Get('agenda')
  async agenda(@Request() req: any, @Query('data') data?: string) {
    return this.agendamentoService.agendaDoProfissional(req.user.userId, data);
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO (só o profissional marca a própria consulta)
  @Patch(':id/realizar')                 // <-- NOVO
  async realizar(@Request() req: any, @Param('id') idAgendamento: string) {   // <-- NOVO
    return this.agendamentoService.realizar(req.user.userId, idAgendamento);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Patch(':id/faltar')                   // <-- NOVO
  async faltar(@Request() req: any, @Param('id') idAgendamento: string) {   // <-- NOVO
    return this.agendamentoService.faltar(req.user.userId, idAgendamento);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Patch(':id/cancelar')                 // <-- NOVO
  async cancelar(@Request() req: any, @Param('id') idAgendamento: string) {   // <-- NOVO
    return this.agendamentoService.cancelar(req.user.userId, idAgendamento);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Patch(':id/reagendar')                // <-- NOVO
  async reagendar(                       // <-- NOVO
    @Request() req: any,                 // <-- NOVO
    @Param('id') idAgendamento: string,  // <-- NOVO
    @Body() dados: ReagendarAgendamentoDto,   // <-- NOVO
  ) {                                    // <-- NOVO
    return this.agendamentoService.reagendar(req.user.userId, idAgendamento, dados);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Get('meus-horarios')                  // <-- NOVO
  async meusHorarios(                    // <-- NOVO
    @Request() req: any,                 // <-- NOVO
    @Query('data') data: string,         // <-- NOVO
    @Query('ignorar') ignorar?: string,  // <-- NOVO
  ) {                                    // <-- NOVO
    return this.agendamentoService.meusHorarios(req.user.userId, data, ignorar);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PACIENTE')                     // <-- NOVO (o paciente vê os agendamentos DELE)
  @Get('meus')                           // <-- NOVO
  async meus(@Request() req: any, @Query('aba') aba?: string) {   // <-- NOVO
    return this.agendamentoService.meusAgendamentos(req.user.userId, aba);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)              // <-- NOVO
  @Roles('PACIENTE')                                // <-- NOVO
  @Post(':id/solicitar-reagendamento')             // <-- NOVO
  async solicitarReagendamento(                    // <-- NOVO
    @Request() req: any,                           // <-- NOVO
    @Param('id') idAgendamento: string,            // <-- NOVO
    @Body() dados: ReagendarAgendamentoDto,         // <-- NOVO
  ) {                                              // <-- NOVO
    return this.agendamentoService.solicitarReagendamento(req.user.userId, idAgendamento, dados);   // <-- NOVO
  }

  @UseGuards(JwtAuthGuard, RolesGuard)              // <-- NOVO
  @Roles('PACIENTE')                                // <-- NOVO
  @Post(':id/solicitar-cancelamento')              // <-- NOVO
  async solicitarCancelamento(@Request() req: any, @Param('id') idAgendamento: string) {   // <-- NOVO
    return this.agendamentoService.solicitarCancelamento(req.user.userId, idAgendamento);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Get('solicitacoes')                   // <-- NOVO
  async solicitacoes(@Request() req: any) {   // <-- NOVO
    return this.agendamentoService.solicitacoesConsulta(req.user.userId);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         // <-- NOVO
  @Roles('PROFISSIONAL')                       // <-- NOVO
  @Patch('solicitacoes/:id')                   // <-- NOVO
  async responderSolicitacao(                  // <-- NOVO
    @Request() req: any,                       // <-- NOVO
    @Param('id') idSolicitacao: string,        // <-- NOVO
    @Body() dados: ResponderSolicitacaoDto,     // <-- NOVO
  ) {                                          // <-- NOVO
    return this.agendamentoService.responderSolicitacao(req.user.userId, idSolicitacao, dados.acao);   // <-- NOVO
  }

}