import { Controller, Get, Query, UseGuards, Request, Res, StreamableFile } from '@nestjs/common';
import { RelatorioService } from './relatorio.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('relatorios')
export class RelatorioController {
  constructor(private readonly relatorioService: RelatorioService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Get('financeiro')
  async financeiro(@Request() req: any, @Query('mes') mes?: string) {
    return this.relatorioService.financeiro(req.user.userId, mes);
  }

    @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Get('atendimento')
  async atendimento(@Request() req: any, @Query('mes') mes?: string) {
    return this.relatorioService.atendimento(req.user.userId, mes);
  }

    @UseGuards(JwtAuthGuard, RolesGuard)   
  @Roles('PROFISSIONAL')                 
  @Get('financeiro/pdf')                 
  async financeiroPdf(                   
    @Request() req: any,                 
    @Query('mes') mes: string | undefined, 
    @Res({ passthrough: true }) res: any,  
  ): Promise<StreamableFile> {           
    const buffer = await this.relatorioService.financeiroPdf(req.user.userId, mes); 
    res.set({                            
      'Content-Type': 'application/pdf', 
      'Content-Disposition': 'attachment; filename="relatorio-financeiro.pdf"', 
    });                                  
    return new StreamableFile(buffer);   
  }                          
  
    @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PROFISSIONAL')                 // <-- NOVO
  @Get('atendimento/pdf')                // <-- NOVO
  async atendimentoPdf(                  // <-- NOVO
    @Request() req: any,                 // <-- NOVO
    @Query('mes') mes: string | undefined, // <-- NOVO
    @Res({ passthrough: true }) res: any,  // <-- NOVO
  ): Promise<StreamableFile> {           // <-- NOVO
    const buffer = await this.relatorioService.atendimentoPdf(req.user.userId, mes); // <-- NOVO
    res.set({                            // <-- NOVO
      'Content-Type': 'application/pdf', // <-- NOVO
      'Content-Disposition': 'attachment; filename="relatorio-atendimento.pdf"', // <-- NOVO
    });                                  // <-- NOVO
    return new StreamableFile(buffer);   // <-- NOVO
  }                                      // <-- NOVO
}