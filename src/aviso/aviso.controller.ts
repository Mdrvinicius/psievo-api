import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Request, Query } from '@nestjs/common';
import { AvisoService } from './aviso.service';
import { AvisoDto } from './dto/aviso.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('avisos')
export class AvisoController {
  constructor(private readonly avisoService: AvisoService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Get()
  async listar(@Request() req: any) {
    return this.avisoService.listarAvisos(req.user.userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Post()
  async criar(@Request() req: any, @Body() dados: AvisoDto) {
    return this.avisoService.criarAviso(req.user.userId, dados);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Patch(':id')
  async editar(@Request() req: any, @Param('id') idAviso: string, @Body() dados: AvisoDto) {
    return this.avisoService.editarAviso(req.user.userId, idAviso, dados);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Delete(':id')
  async remover(@Request() req: any, @Param('id') idAviso: string) {
    return this.avisoService.removerAviso(req.user.userId, idAviso);
  }

   @UseGuards(JwtAuthGuard, RolesGuard)   // <-- NOVO
  @Roles('PACIENTE')                     // <-- NOVO (o PACIENTE lê os avisos dele)
  @Get('meus')                           // <-- NOVO
  async meus(@Request() req: any, @Query('idProfissional') idProfissional?: string) {   // <-- NOVO
    return this.avisoService.avisosDoPaciente(req.user.userId, idProfissional);   // <-- NOVO
  }

  
}