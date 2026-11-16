import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ProfissionalService } from './profissional.service';
import { BuscarProfissionaisDto } from './dto/buscar-profissionais.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('profissionais')
export class ProfissionalController {
  constructor(private readonly profissionalService: ProfissionalService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PACIENTE', 'ADMIN')
  @Get()
  async buscar(@Query() filtros: BuscarProfissionaisDto) {
    return this.profissionalService.buscar(filtros);
  }
}