import { IsString, IsNotEmpty, Length, IsOptional } from 'class-validator';
import { DadosAcessoDto } from './dados-acesso.dto';

export class CadastrarClinicaDto extends DadosAcessoDto {
  @IsString()
  @IsNotEmpty()
  nomeClinica: string;

  @IsString()
  @Length(14, 14)
  cnpj: string;

  @IsOptional()
  @IsString()
  telefoneClinica?: string;
}