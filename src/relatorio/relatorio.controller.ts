import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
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
}