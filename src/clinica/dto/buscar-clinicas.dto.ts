import { IsString, IsOptional } from 'class-validator';

export class BuscarClinicasDto {
  @IsOptional()
  @IsString()
  nome?: string;

  @IsOptional()
  @IsString()
  codigo?: string;
}