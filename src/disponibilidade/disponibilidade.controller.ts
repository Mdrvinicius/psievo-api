import { Controller, Post, Get, Patch, Body, Query, UseGuards, Request } from '@nestjs/common';
import { DisponibilidadeService } from './disponibilidade.service';
import { SalvarDisponibilidadeDto } from './dto/salvar-disponibilidade.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { EditarSlotDto } from './dto/editar-slot.dto';

@Controller('disponibilidade')
export class DisponibilidadeController {
  constructor(private readonly disponibilidadeService: DisponibilidadeService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PROFISSIONAL')
  @Post()
  async salvar(@Request() req: any, @Body() dados: SalvarDisponibilidadeDto) {
    return this.disponibilidadeService.salvar(req.user.userId, dados);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)      // <-- NOVO
  @Roles('PROFISSIONAL')                    // <-- NOVO
  @Get()                                    // <-- NOVO
  async listar(@Request() req: any) {       // <-- NOVO
    return this.disponibilidadeService.listar(req.user.userId);   // <-- NOVO
  }


  @UseGuards(JwtAuthGuard, RolesGuard)                          // <-- NOVO
  @Roles('PROFISSIONAL')                                        // <-- NOVO
  @Get('grade')                                                 // <-- NOVO
  async grade(@Request() req: any, @Query('inicio') inicio: string) {   // <-- NOVO
    return this.disponibilidadeService.gradeSemana(req.user.userId, inicio);   // <-- NOVO
  }
   
  @UseGuards(JwtAuthGuard, RolesGuard)                        // <-- NOVO
  @Roles('PROFISSIONAL')                                      // <-- NOVO
  @Patch('slot')                                              // <-- NOVO
  async editarSlot(@Request() req: any, @Body() dados: EditarSlotDto) {   // <-- NOVO
    return this.disponibilidadeService.editarSlot(req.user.userId, dados);   // <-- NOVO
  }
  
}