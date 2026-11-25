import { Controller, Post, Patch, Param, Body, Get, Query, UseGuards, Request } from '@nestjs/common';
import { ClinicaService } from './clinica.service';
import { SolicitarVinculoClinicaDto } from './dto/solicitar-vinculo-clinica.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { BuscarClinicasDto } from './dto/buscar-clinicas.dto';
import { ResponderVinculoClinicaDto } from './dto/responder-vinculo-clinica.dto';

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


}