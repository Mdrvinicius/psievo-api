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
import { DefinirValorConsultaDto } from './dto/definir-valor-consulta.dto';   // <-- NOVO
import { AtualizarStatusPagamentoDto } from './dto/atualizar-status-pagamento.dto';   // <-- NOVO

@Controller('clinica')
export class ClinicaController {
  constructor(private readonly clinicaService: ClinicaService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PACIENTE')
  @Post('solicitar-vinculo')
  async solicitar(@Request() req: any, @Body() dados: SolicitarVinculoClinicaDto) {
    return this.clinicaService.solicitar(req.user.userId, dados.idClinica);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)              // <-- NOVO
  @Roles('PACIENTE')                               // <-- NOVO
  @Get('buscar')                                   // <-- NOVO
  async buscar(@Query() filtros: BuscarClinicasDto) {   // <-- NOVO
    return this.clinicaService.buscar(filtros);          // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)              // <-- NOVO
  @Roles('ADMIN')                                  // <-- NOVO (a clínica responde)
  @Get('solicitacoes')                             // <-- NOVO
  async solicitacoesPendentes(@Request() req: any) {   // <-- NOVO
    return this.clinicaService.solicitacoesPendentes(req.user.userId);   // <-- NOVO
  }

   @UseGuards(JwtAuthGuard, RolesGuard)                     // <-- NOVO
  @Roles('ADMIN')                                         // <-- NOVO
  @Patch('solicitacoes/:id')                              // <-- NOVO
  async responder(                                        // <-- NOVO
    @Request() req: any,                                  // <-- NOVO
    @Param('id') idVinculo: string,                       // <-- NOVO
    @Body() dados: ResponderVinculoClinicaDto,            // <-- NOVO
  ) {                                                      // <-- NOVO
    return this.clinicaService.responder(                 // <-- NOVO
      req.user.userId,                                    // <-- NOVO
      idVinculo,                                          // <-- NOVO
      dados.acao,                                         // <-- NOVO
    );                                                     // <-- NOVO
  }

  @UseGuards(JwtAuthGuard, RolesGuard)              // <-- NOVO
  @Roles('ADMIN')                                  // <-- NOVO (a clínica vê seus pacientes)
  @Get('pacientes')                                // <-- NOVO
  async pacientes(@Request() req: any, @Query() filtros: ListarPacientesDto) {   // <-- NOVO
    return this.clinicaService.pacientes(req.user.userId, filtros);   // <-- NOVO
  }

  @UseGuards(JwtAuthGuard, RolesGuard)                     // <-- NOVO
  @Roles('ADMIN')                                         // <-- NOVO
  @Get('pacientes/:id')                                   // <-- NOVO
  async detalhesPaciente(@Request() req: any, @Param('id') idPaciente: string) {   // <-- NOVO
    return this.clinicaService.detalhesPaciente(req.user.userId, idPaciente);   // <-- NOVO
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
      idPaciente,              // <-- MUDOU (estava dados.idProfissional)
      dados.idProfissional,    // <-- MUDOU (estava idPaciente)
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)                     // <-- NOVO
  @Roles('ADMIN')                                         // <-- NOVO
  @Delete('atribuicoes/:id')                              // <-- NOVO
  async removerAtribuicao(@Request() req: any, @Param('id') idAtribuicao: string) {   // <-- NOVO
    return this.clinicaService.removerAtribuicao(req.user.userId, idAtribuicao);   // <-- NOVO
  }

  // desvincular um paciente da clinica (o :id é o id do PACIENTE)
  @UseGuards(JwtAuthGuard, RolesGuard)                     // <-- NOVO
  @Roles('ADMIN')                                         // <-- NOVO
  @Delete('pacientes/:id/vinculo')                        // <-- NOVO
  async desvincular(@Request() req: any, @Param('id') idPaciente: string) {   // <-- NOVO
    return this.clinicaService.desvincularPaciente(req.user.userId, idPaciente);   // <-- NOVO
  }

  @UseGuards(JwtAuthGuard, RolesGuard)              // <-- NOVO
  @Roles('PACIENTE')                               // <-- NOVO (o paciente vê suas clínicas)
  @Get('minhas')                                   // <-- NOVO
  async minhasClinicas(@Request() req: any) {      // <-- NOVO
    return this.clinicaService.minhasClinicas(req.user.userId);   // <-- NOVO
  }


   @UseGuards(JwtAuthGuard, RolesGuard)                              // <-- NOVO
  @Roles('ADMIN')                                                  // <-- NOVO
  @Get('pacientes/:id/consultas')                                  // <-- NOVO
  async consultasPaciente(@Request() req: any, @Param('id') idPaciente: string) {   // <-- NOVO
    return this.clinicaService.consultasPaciente(req.user.userId, idPaciente);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('ADMIN')                        // <-- NOVO (só a clínica vê o resumo do seu paciente)
  @Get('pacientes/:id/resumo')           // <-- NOVO
  async resumoPaciente(@Request() req: any, @Param('id') idPaciente: string) {   // <-- NOVO
    return this.clinicaService.resumoPaciente(req.user.userId, idPaciente);       // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         // <-- NOVO
  @Roles('ADMIN')                              // <-- NOVO
  @Patch('pacientes/:id/valor-consulta')       // <-- NOVO
  async definirValorConsulta(                  // <-- NOVO
    @Request() req: any,                       // <-- NOVO
    @Param('id') idPaciente: string,           // <-- NOVO
    @Body() dados: DefinirValorConsultaDto,     // <-- NOVO
  ) {                                          // <-- NOVO
    return this.clinicaService.definirValorConsulta(req.user.userId, idPaciente, dados.valor);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         // <-- NOVO
  @Roles('ADMIN')                              // <-- NOVO
  @Get('pacientes/:id/pagamentos')             // <-- NOVO
  async pagamentosPaciente(@Request() req: any, @Param('id') idPaciente: string) {   // <-- NOVO
    return this.clinicaService.pagamentosPaciente(req.user.userId, idPaciente);       // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         // <-- NOVO
  @Roles('ADMIN')                              // <-- NOVO
  @Patch('pagamentos/:id')                     // <-- NOVO
  async atualizarStatusPagamento(              // <-- NOVO
    @Request() req: any,                       // <-- NOVO
    @Param('id') idPagamento: string,          // <-- NOVO
    @Body() dados: AtualizarStatusPagamentoDto, // <-- NOVO
  ) {                                          // <-- NOVO
    return this.clinicaService.atualizarStatusPagamento(req.user.userId, idPagamento, dados.acao);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('ADMIN')                        // <-- NOVO
  @Get('profissionais')                  // <-- NOVO
  async profissionaisDaClinica(@Request() req: any, @Query('busca') busca?: string) {   // <-- NOVO
    return this.clinicaService.profissionaisDaClinica(req.user.userId, busca);           // <-- NOVO
  }

      @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('acompanhamento')
  async acompanhamento(@Request() req: any, @Query('mes') mes?: string) {   // <-- MUDOU (recebe mes)
    return this.clinicaService.acompanhamento(req.user.userId, mes);         // <-- MUDOU
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('ADMIN')                        // <-- NOVO
  @Get('profissionais/:id')              // <-- NOVO
  async detalheProfissional(@Request() req: any, @Param('id') idProfissional: string) {   // <-- NOVO
    return this.clinicaService.detalheProfissional(req.user.userId, idProfissional);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)                     // <-- NOVO
  @Roles('ADMIN')                                          // <-- NOVO
  @Get('profissionais/:id/agenda')                         // <-- NOVO
  async agendaProfissional(                                // <-- NOVO
    @Request() req: any,                                   // <-- NOVO
    @Param('id') idProfissional: string,                   // <-- NOVO
    @Query('inicio') inicio: string,                       // <-- NOVO
  ) {                                                      // <-- NOVO
    return this.clinicaService.agendaProfissional(req.user.userId, idProfissional, inicio); // <-- MUDOU (era req.user.sub)
  } 

      @UseGuards(JwtAuthGuard, RolesGuard)                     // <-- NOVO
  @Roles('ADMIN')                                          // <-- NOVO
  @Delete('profissionais/:id/vinculo')                     // <-- NOVO
  async encerrarVinculoProfissional(@Request() req: any, @Param('id') idProfissional: string) {   // <-- NOVO
    return this.clinicaService.encerrarVinculoProfissional(req.user.userId, idProfissional);   // <-- NOVO
  }                                                         // <-- NOVO

}