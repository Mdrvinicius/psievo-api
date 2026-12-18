import { Controller, Post, Patch, Delete, Param, Body, Get, Query, UseGuards, Request } from '@nestjs/common';
import { ClinicaService } from './clinica.service';
import { SolicitarVinculoClinicaDto } from './dto/solicitar-vinculo-clinica.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { BuscarClinicasDto } from './dto/buscar-clinicas.dto';
import { ResponderVinculoClinicaDto } from './dto/responder-vinculo-clinica.dto';
import { ListarPacientesDto } from './dto/listar-pacientes.dto';
import { AtribuirProfissionalDto } from './dto/atribuir-profissional.dto'; 
import { DefinirValorConsultaDto } from './dto/definir-valor-consulta.dto';   
import { AtualizarStatusPagamentoDto } from './dto/atualizar-status-pagamento.dto';   

@Controller('clinica')
export class ClinicaController {
  constructor(private readonly clinicaService: ClinicaService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PACIENTE')
  @Post('solicitar-vinculo')
  async solicitar(@Request() req: any, @Body() dados: SolicitarVinculoClinicaDto) {
    return this.clinicaService.solicitar(req.user.userId, dados.idClinica);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)              
  @Roles('PACIENTE')                               
  @Get('buscar')                                   
  async buscar(@Query() filtros: BuscarClinicasDto) {   
    return this.clinicaService.buscar(filtros);          
  }

    @UseGuards(JwtAuthGuard, RolesGuard)              
  @Roles('ADMIN')                                  
  @Get('solicitacoes')                             
  async solicitacoesPendentes(@Request() req: any) {   
    return this.clinicaService.solicitacoesPendentes(req.user.userId);   
  }

   @UseGuards(JwtAuthGuard, RolesGuard)                     
  @Roles('ADMIN')                                         
  @Patch('solicitacoes/:id')                              
  async responder(                                        
    @Request() req: any,                                  
    @Param('id') idVinculo: string,                       
    @Body() dados: ResponderVinculoClinicaDto,            
  ) {                                                      
    return this.clinicaService.responder(                 
      req.user.userId,                                    
      idVinculo,                                          
      dados.acao,                                         
    );                                                     
  }

  @UseGuards(JwtAuthGuard, RolesGuard)              
  @Roles('ADMIN')                                   
  @Get('pacientes')                                
  async pacientes(@Request() req: any, @Query() filtros: ListarPacientesDto) {   
    return this.clinicaService.pacientes(req.user.userId, filtros);   
  }

  @UseGuards(JwtAuthGuard, RolesGuard)                     
  @Roles('ADMIN')                                         
  @Get('pacientes/:id')                                   
  async detalhesPaciente(@Request() req: any, @Param('id') idPaciente: string) {   
    return this.clinicaService.detalhesPaciente(req.user.userId, idPaciente);   
  }


  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Post('pacientes/:id/atribuir')
  async atribuir(
    @Request() req: any,
    @Param('id') idPaciente: string,
    @Body() dados: AtribuirProfissionalDto,
  ) {
    return this.clinicaService.atribuirProfissional(
      req.user.userId,
      idPaciente,               
      dados.idProfissional,    
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)                     
  @Roles('ADMIN')                                         
  @Delete('atribuicoes/:id')                              
  async removerAtribuicao(@Request() req: any, @Param('id') idAtribuicao: string) {   
    return this.clinicaService.removerAtribuicao(req.user.userId, idAtribuicao);   
  }

  // desvincular um paciente da clinica (o :id é o id do PACIENTE)
  @UseGuards(JwtAuthGuard, RolesGuard)                     
  @Roles('ADMIN')                                         
  @Delete('pacientes/:id/vinculo')                        
  async desvincular(@Request() req: any, @Param('id') idPaciente: string) {   
    return this.clinicaService.desvincularPaciente(req.user.userId, idPaciente);   
  }

  @UseGuards(JwtAuthGuard, RolesGuard)              
  @Roles('PACIENTE')                                
  @Get('minhas')                                   
  async minhasClinicas(@Request() req: any) {      
    return this.clinicaService.minhasClinicas(req.user.userId);   
  }


   @UseGuards(JwtAuthGuard, RolesGuard)                              
  @Roles('ADMIN')                                                  
  @Get('pacientes/:id/consultas')                                  
  async consultasPaciente(@Request() req: any, @Param('id') idPaciente: string) {   
    return this.clinicaService.consultasPaciente(req.user.userId, idPaciente);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('ADMIN')                         
  @Get('pacientes/:id/resumo')           
  async resumoPaciente(@Request() req: any, @Param('id') idPaciente: string) {   
    return this.clinicaService.resumoPaciente(req.user.userId, idPaciente);       
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         
  @Roles('ADMIN')                              
  @Patch('pacientes/:id/valor-consulta')       
  async definirValorConsulta(                  
    @Request() req: any,                       
    @Param('id') idPaciente: string,           
    @Body() dados: DefinirValorConsultaDto,     
  ) {                                          
    return this.clinicaService.definirValorConsulta(req.user.userId, idPaciente, dados.valor);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         
  @Roles('ADMIN')                              
  @Get('pacientes/:id/pagamentos')             
  async pagamentosPaciente(@Request() req: any, @Param('id') idPaciente: string) {   
    return this.clinicaService.pagamentosPaciente(req.user.userId, idPaciente);       
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         
  @Roles('ADMIN')                              
  @Patch('pagamentos/:id')                     
  async atualizarStatusPagamento(              
    @Request() req: any,                       
    @Param('id') idPagamento: string,          
    @Body() dados: AtualizarStatusPagamentoDto, 
  ) {                                          
    return this.clinicaService.atualizarStatusPagamento(req.user.userId, idPagamento, dados.acao);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('ADMIN')                        
  @Get('profissionais')                  
  async profissionaisDaClinica(@Request() req: any, @Query('busca') busca?: string) {   
    return this.clinicaService.profissionaisDaClinica(req.user.userId, busca);           
  }

      @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('acompanhamento')
  async acompanhamento(@Request() req: any, @Query('mes') mes?: string) {    
    return this.clinicaService.acompanhamento(req.user.userId, mes);         
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('ADMIN')                        
  @Get('profissionais/:id')              
  async detalheProfissional(@Request() req: any, @Param('id') idProfissional: string) {   
    return this.clinicaService.detalheProfissional(req.user.userId, idProfissional);   
  }

    @UseGuards(JwtAuthGuard, RolesGuard)                     
  @Roles('ADMIN')                                          
  @Get('profissionais/:id/agenda')                         
  async agendaProfissional(                                
    @Request() req: any,                                   
    @Param('id') idProfissional: string,                   
    @Query('inicio') inicio: string,                       
  ) {                                                      
    return this.clinicaService.agendaProfissional(req.user.userId, idProfissional, inicio); 
  } 

      @UseGuards(JwtAuthGuard, RolesGuard)                     
  @Roles('ADMIN')                                          
  @Delete('profissionais/:id/vinculo')                     
  async encerrarVinculoProfissional(@Request() req: any, @Param('id') idProfissional: string) {   
    return this.clinicaService.encerrarVinculoProfissional(req.user.userId, idProfissional);   
  }                                                         


  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('painel-hoje')
  async painelHoje(@Request() req: any) {
    return this.clinicaService.painelHoje(req.user.userId);
  }

}