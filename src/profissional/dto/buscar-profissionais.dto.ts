import { IsString, IsOptional, IsIn } from 'class-validator';

export class BuscarProfissionaisDto {
  @IsOptional()
  @IsString()
  nome?: string;

  @IsOptional()
  @IsString()
  codigo?: string;

  @IsOptional()
  @IsIn(['PSICOLOGO', 'PSIQUIATRA'], { message: 'A profissão deve ser PSICOLOGO ou PSIQUIATRA' })
  profissao?: string;
}