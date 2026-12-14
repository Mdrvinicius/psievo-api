import { Controller, Get, Query, UseGuards, Request, Res, StreamableFile  } from '@nestjs/common';
import { RelatorioClinicaService } from './relatorio-clinica.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('clinica/relatorios')
export class RelatorioClinicaController {
  constructor(private readonly service: RelatorioClinicaService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('financeiro')
  async financeiro(
    @Request() req: any,
    @Query('mes') mes?: string,
    @Query('profissional') profissional?: string,
  ) {
    return this.service.financeiro(req.user.userId, mes, profissional);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get('atendimento')
  async atendimento(
    @Request() req: any,
    @Query('mes') mes?: string,
    @Query('profissional') profissional?: string,
  ) {
    return this.service.atendimento(req.user.userId, mes, profissional);
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('ADMIN')                        
  @Get('financeiro/pdf')                 
  async financeiroPdf(                   
    @Request() req: any,                 
    @Query('mes') mes: string | undefined,            
    @Query('profissional') profissional: string | undefined, 
    @Res({ passthrough: true }) res: any, 
  ): Promise<StreamableFile> {           
    const buffer = await this.service.financeiroPdf(req.user.userId, mes, profissional); 
    res.set({                            
      'Content-Type': 'application/pdf', 
      'Content-Disposition': 'attachment; filename="relatorio-clinica-financeiro.pdf"', 
    });                                  
    return new StreamableFile(buffer);   
  }                                      

  @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('ADMIN')                        
  @Get('atendimento/pdf')                
  async atendimentoPdf(                  
    @Request() req: any,                 
    @Query('mes') mes: string | undefined,            
    @Query('profissional') profissional: string | undefined, 
    @Res({ passthrough: true }) res: any, 
  ): Promise<StreamableFile> {           
    const buffer = await this.service.atendimentoPdf(req.user.userId, mes, profissional); 
    res.set({                            
      'Content-Type': 'application/pdf', 
      'Content-Disposition': 'attachment; filename="relatorio-clinica-atendimento.pdf"', 
    });                                  
    return new StreamableFile(buffer);   
  }                                      
}