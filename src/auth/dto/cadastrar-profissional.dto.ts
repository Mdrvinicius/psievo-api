import {
  IsString,
  IsEmail,
  MinLength,
  IsIn,
  IsOptional,
  IsNotEmpty,     
  Length,
} from 'class-validator';

export class CadastrarProfissionalDto {
  @IsString()
  @IsNotEmpty()
  nome: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  senha: string;

  @IsString()
  @Length(11, 11)
  cpf: string;

  @IsIn(['PSICOLOGO', 'PSIQUIATRA'])
  profissao: string;

  @IsString()
  @IsNotEmpty()
  registro: string;

  @IsOptional()
  @IsString()
  rqe?: string;

  @IsOptional()
  @IsString()
  telefone?: string;
}