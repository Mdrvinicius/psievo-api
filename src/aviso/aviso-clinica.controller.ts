import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { AvisoService } from './aviso.service';
import { AvisoDto } from './dto/aviso.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('clinica/avisos')
export class AvisoClinicaController {
  constructor(private readonly avisoService: AvisoService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get()
  async listar(@Request() req: any) {
    return this.avisoService.listarAvisosClinica(req.user.userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Post()
  async criar(@Request() req: any, @Body() dados: AvisoDto) {
    return this.avisoService.criarAvisoClinica(req.user.userId, dados);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Patch(':id')
  async editar(@Request() req: any, @Param('id') idAviso: string, @Body() dados: AvisoDto) {
    return this.avisoService.editarAvisoClinica(req.user.userId, idAviso, dados);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Delete(':id')
  async remover(@Request() req: any, @Param('id') idAviso: string) {
    return this.avisoService.removerAvisoClinica(req.user.userId, idAviso);
  }
}