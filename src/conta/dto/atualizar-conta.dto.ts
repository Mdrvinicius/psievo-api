import { IsOptional, IsString, IsEmail, MinLength, IsDateString } from 'class-validator';

export class AtualizarContaDto {
  @IsOptional() @IsString() @MinLength(1)
  nome?: string;

  @IsOptional() @IsEmail()
  email?: string;

  @IsOptional() @IsString()
  telefone?: string;

  // paciente
  @IsOptional() @IsDateString()
  dataNascimento?: string;

  // profissional
  @IsOptional() @IsString()
  registro?: string;

  // clínica
  @IsOptional() @IsString()
  nomeClinica?: string;

  @IsOptional() @IsString()
  cnpj?: string;

  @IsOptional() @IsEmail()
  emailContato?: string;
}