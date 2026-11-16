import { Controller, Post, Get, Patch, Body, Param, UseGuards, Request } from '@nestjs/common';
import { VinculoService } from './vinculo.service';
import { SolicitarVinculoDto } from './dto/solicitar-vinculo.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ResponderVinculoDto } from './dto/responder-vinculo.dto';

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
  
}