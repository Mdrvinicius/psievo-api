import { IsOptional, IsString, IsIn } from 'class-validator';

export class ListarPacientesDto {
  @IsOptional()
  @IsIn(['ATIVO', 'ENCERRADO'], { message: 'status deve ser ATIVO ou ENCERRADO' })
  status?: string;

  @IsOptional()
  @IsString()
  busca?: string;
}