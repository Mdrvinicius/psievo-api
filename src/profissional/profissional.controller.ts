import { Controller, Get, Query, UseGuards, Request, Param, Patch, Body, Delete, Post    } from '@nestjs/common';
import { ProfissionalService } from './profissional.service';
import { BuscarProfissionaisDto } from './dto/buscar-profissionais.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { DefinirValorConsultaDto } from './dto/definir-valor-consulta.dto';   
import { AtualizarStatusPagamentoDto } from './dto/atualizar-status-pagamento.dto';  
import { CriarPacienteGeradoDto } from './dto/criar-paciente-gerado.dto';   // <-- NOVO

@Controller('profissionais')
export class ProfissionalController {
  constructor(private readonly profissionalService: ProfissionalService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PACIENTE', 'ADMIN')
  @Get()
  async buscar(@Query() filtros: BuscarProfissionaisDto) {
    return this.profissionalService.buscar(filtros);
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO (o profissional vê os pacientes DELE)
  @Get('pacientes')                      // <-- NOVO
  async pacientes(                       // <-- NOVO
    @Request() req: any,                 // <-- NOVO
    @Query('status') status?: string,    // <-- NOVO
    @Query('busca') busca?: string,      // <-- NOVO
  ) {                                    // <-- NOVO
    return this.profissionalService.pacientesDoProfissional(req.user.userId, { status, busca });   // <-- NOVO
  }
   
    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Get('pacientes/:id')                  // <-- NOVO
  async detalhePaciente(@Request() req: any, @Param('id') idPaciente: string) {   // <-- NOVO
    return this.profissionalService.detalhePacienteProfissional(req.user.userId, idPaciente);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Get('pacientes/:id/resumo')           // <-- NOVO
  async resumoPaciente(@Request() req: any, @Param('id') idPaciente: string) {   // <-- NOVO
    return this.profissionalService.resumoPacienteProfissional(req.user.userId, idPaciente);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Get('pacientes/:id/consultas')        // <-- NOVO
  async consultasPaciente(@Request() req: any, @Param('id') idPaciente: string) {   // <-- NOVO
    return this.profissionalService.consultasPacienteProfissional(req.user.userId, idPaciente);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Get('pacientes/:id/pagamentos')       // <-- NOVO
  async pagamentosPaciente(@Request() req: any, @Param('id') idPaciente: string) {   // <-- NOVO
    return this.profissionalService.pagamentosPacienteProfissional(req.user.userId, idPaciente);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)         // <-- NOVO
  @Roles('PROFISSIONAL')                       // <-- NOVO
  @Patch('pacientes/:id/valor-consulta')       // <-- NOVO
  async definirValorConsulta(                  // <-- NOVO
    @Request() req: any,                       // <-- NOVO
    @Param('id') idPaciente: string,           // <-- NOVO
    @Body() dados: DefinirValorConsultaDto,     // <-- NOVO
  ) {                                          // <-- NOVO
    return this.profissionalService.definirValorConsultaProfissional(req.user.userId, idPaciente, dados.valor);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Patch('pagamentos/:id')               // <-- NOVO
  async atualizarStatusPagamento(        // <-- NOVO
    @Request() req: any,                 // <-- NOVO
    @Param('id') idPagamento: string,    // <-- NOVO
    @Body() dados: AtualizarStatusPagamentoDto,   // <-- NOVO
  ) {                                    // <-- NOVO
    return this.profissionalService.atualizarStatusPagamentoProfissional(req.user.userId, idPagamento, dados.acao);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Delete('pacientes/:id/vinculo')       // <-- NOVO
  async desvincular(@Request() req: any, @Param('id') idPaciente: string) {   // <-- NOVO
    return this.profissionalService.desvincularPacienteProfissional(req.user.userId, idPaciente);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Post('pacientes')                     // <-- NOVO
  async criarPacienteGerado(@Request() req: any, @Body() dados: CriarPacienteGeradoDto) {   // <-- NOVO
    return this.profissionalService.criarPacienteGerado(req.user.userId, dados);   // <-- NOVO
  }

}