import { Controller, Get, Post, Body, Query, Param, Patch, UseGuards, Request } from '@nestjs/common';
import { AgendamentoService } from './agendamento.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CriarAgendamentoDto } from './dto/criar-agendamento.dto';
import { CriarAgendamentoProfissionalDto } from './dto/criar-agendamento-profissional.dto';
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
    @Query('idClinica') idClinica?: string,   
  ) {
    return this.agendamentoService.horariosDisponiveis(
      req.user.userId,
      idProfissional,
      data,
      idClinica || null, 
    );
  }


  @UseGuards(JwtAuthGuard, RolesGuard)      
  @Roles('PACIENTE')                       
  @Post()                               
  async criar(@Request() req: any, @Body() dados: CriarAgendamentoDto) {  
    return this.agendamentoService.criar(req.user.userId, dados);   
  }

  @UseGuards(JwtAuthGuard, RolesGuard)                     
  @Roles('PROFISSIONAL')                                   
  @Patch(':id/responder')                                 
  async responder(                                        
    @Request() req: any,                                  
    @Param('id') idAgendamento: string,                   
    @Body() dados: ResponderAgendamentoDto,               
  ) {                                                      
    return this.agendamentoService.responder(             
      req.user.userId,                                    
      idAgendamento,                                      
      dados.acao,                                         
    );                                                     
  }

  @UseGuards(JwtAuthGuard, RolesGuard)       
  @Roles('PROFISSIONAL')                     
  @Get('pendentes')                          
  async pendentes(@Request() req: any) {     
    return this.agendamentoService.pendentes(req.user.userId);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Get('agenda')
  async agenda(@Request() req: any, @Query('data') data?: string) {
    return this.agendamentoService.agendaDoProfissional(req.user.userId, data);
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('PROFISSIONAL')                 
  @Patch(':id/realizar')                 
  async realizar(@Request() req: any, @Param('id') idAgendamento: string) {   
    return this.agendamentoService.realizar(req.user.userId, idAgendamento);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('PROFISSIONAL')                 
  @Patch(':id/faltar')                   
  async faltar(@Request() req: any, @Param('id') idAgendamento: string) {   
    return this.agendamentoService.faltar(req.user.userId, idAgendamento);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('PROFISSIONAL')                 
  @Patch(':id/cancelar')                 
  async cancelar(@Request() req: any, @Param('id') idAgendamento: string) {   
    return this.agendamentoService.cancelar(req.user.userId, idAgendamento);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('PROFISSIONAL')                 
  @Patch(':id/reagendar')                
  async reagendar(                       
    @Request() req: any,                 
    @Param('id') idAgendamento: string,  
    @Body() dados: ReagendarAgendamentoDto,   
  ) {                                    
    return this.agendamentoService.reagendar(req.user.userId, idAgendamento, dados);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('PROFISSIONAL')                 
  @Get('meus-horarios')                  
  async meusHorarios(                    
    @Request() req: any,                 
    @Query('data') data: string,         
    @Query('ignorar') ignorar?: string,  
  ) {                                    
    return this.agendamentoService.meusHorarios(req.user.userId, data, ignorar);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('PACIENTE')                      
  @Get('meus')                           
  async meus(@Request() req: any, @Query('aba') aba?: string) {   
    return this.agendamentoService.meusAgendamentos(req.user.userId, aba);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)              
  @Roles('PACIENTE')                                
  @Post(':id/solicitar-reagendamento')             
  async solicitarReagendamento(                    
    @Request() req: any,                           
    @Param('id') idAgendamento: string,            
    @Body() dados: ReagendarAgendamentoDto,         
  ) {                                              
    return this.agendamentoService.solicitarReagendamento(req.user.userId, idAgendamento, dados);   
  }

  @UseGuards(JwtAuthGuard, RolesGuard)              
  @Roles('PACIENTE')                                
  @Post(':id/solicitar-cancelamento')              
  async solicitarCancelamento(@Request() req: any, @Param('id') idAgendamento: string) {   
    return this.agendamentoService.solicitarCancelamento(req.user.userId, idAgendamento);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('PROFISSIONAL')                 
  @Get('solicitacoes')                   
  async solicitacoes(@Request() req: any) {   
    return this.agendamentoService.solicitacoesConsulta(req.user.userId);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         
  @Roles('PROFISSIONAL')                       
  @Patch('solicitacoes/:id')                   
  async responderSolicitacao(                  
    @Request() req: any,                       
    @Param('id') idSolicitacao: string,        
    @Body() dados: ResponderSolicitacaoDto,     
  ) {                                          
    return this.agendamentoService.responderSolicitacao(req.user.userId, idSolicitacao, dados.acao);   
  }


  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Post('profissional')
  async criarComoProfissional(@Request() req: any, @Body() dados: CriarAgendamentoProfissionalDto) {
    return this.agendamentoService.criarComoProfissional(req.user.userId, dados);
  }

}