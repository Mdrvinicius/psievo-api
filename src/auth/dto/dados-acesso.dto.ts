import { IsString, IsEmail, MinLength, IsNotEmpty } from 'class-validator';

export class DadosAcessoDto {
  @IsString()
  @IsNotEmpty()
  nome: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  senha: string;
}