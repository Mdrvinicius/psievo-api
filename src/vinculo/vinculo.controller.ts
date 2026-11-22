import { Controller, Post, Get, Patch, Body, Param, UseGuards, Request } from '@nestjs/common';
import { VinculoService } from './vinculo.service';
import { SolicitarVinculoDto } from './dto/solicitar-vinculo.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ResponderVinculoDto } from './dto/responder-vinculo.dto';
import { SituacaoVinculoDto } from './dto/situacao-vinculo.dto'; 

@Controller('vinculos')
export class VinculoController {
  constructor(private readonly vinculoService: VinculoService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PACIENTE')
  @Post()
  async solicitar(@Request() req: any, @Body() dados: SolicitarVinculoDto) {
    return this.vinculoService.solicitar(req.user.userId, dados.idProfissional);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)      // <-- NOVO
  @Roles('PROFISSIONAL')                    // <-- NOVO (só profissional vê as solicitações dele)
  @Get('solicitacoes')                      // <-- NOVO
  async listarSolicitacoes(@Request() req: any) {   
    return this.vinculoService.listarSolicitacoes(req.user.userId);   
  }


  @UseGuards(JwtAuthGuard, RolesGuard)                           
  @Roles('PROFISSIONAL')                                        
  @Patch(':id/responder')                                       
  async responder(                                              
    @Request() req: any,                                        
    @Param('id') idVinculo: string,                             
    @Body() dados: ResponderVinculoDto,                        
  ) {                                                            
    return this.vinculoService.responder(                       
      req.user.userId,                                          
      idVinculo,                                                
      dados.acao as 'ACEITAR' | 'RECUSAR',                      
    );                                                          
  }

  @UseGuards(JwtAuthGuard, RolesGuard)       // <-- NOVO
  @Roles('ADMIN')                            // <-- NOVO (só a clínica solicita)
  @Post('clinica')                           // <-- NOVO
  async solicitarClinica(@Request() req: any, @Body() dados: SolicitarVinculoDto) {   // <-- NOVO
    return this.vinculoService.solicitarClinica(req.user.userId, dados.idProfissional);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)              // <-- NOVO
  @Roles('PROFISSIONAL')                            // <-- NOVO
  @Get('solicitacoes-clinica')                      // <-- NOVO
  async listarSolicitacoesClinica(@Request() req: any) {   // <-- NOVO
    return this.vinculoService.listarSolicitacoesClinica(req.user.userId);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)                    // <-- NOVO
  @Roles('PROFISSIONAL')                                  // <-- NOVO
  @Patch('clinica/:id/responder')                         // <-- NOVO
  async responderClinica(                                 // <-- NOVO
    @Request() req: any,                                  // <-- NOVO
    @Param('id') idVinculo: string,                       // <-- NOVO
    @Body() dados: ResponderVinculoDto,                   // <-- NOVO
  ) {                                                      // <-- NOVO
    return this.vinculoService.responderClinica(          // <-- NOVO
      req.user.userId,                                    // <-- NOVO
      idVinculo,                                          // <-- NOVO
      dados.acao as 'ACEITAR' | 'RECUSAR',                // <-- NOVO
    );                                                     // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)              // <-- NOVO
  @Roles('PACIENTE')                                // <-- NOVO
  @Get('meus-profissionais')                        // <-- NOVO
  async meusProfissionais(@Request() req: any) {    // <-- NOVO
    return this.vinculoService.meusProfissionais(req.user.userId);   // <-- NOVO
  }

    @UseGuards(JwtAuthGuard, RolesGuard)                     // <-- NOVO
  @Roles('ADMIN')                                          // <-- NOVO
  @Get('clinica/meus-profissionais')                       // <-- NOVO
  async meusProfissionaisClinica(@Request() req: any) {    // <-- NOVO
    return this.vinculoService.meusProfissionaisClinica(req.user.userId);   // <-- NOVO
  }

   @UseGuards(JwtAuthGuard, RolesGuard)                     // <-- NOVO
  @Roles('ADMIN')                                          // <-- NOVO (só a clínica)
  @Patch('clinica/:id/situacao')                           // <-- NOVO
  async situacaoVinculo(                                   // <-- NOVO
    @Request() req: any,                                   // <-- NOVO
    @Param('id') idVinculo: string,                        // <-- NOVO
    @Body() dados: SituacaoVinculoDto,                     // <-- NOVO
  ) {                                                       // <-- NOVO
    return this.vinculoService.inativarOuReativar(         // <-- NOVO
      req.user.userId,                                     // <-- NOVO
      idVinculo,                                           // <-- NOVO
      dados.acao as 'INATIVAR' | 'REATIVAR',               // <-- NOVO
    );                                                      // <-- NOVO
  }
  
}