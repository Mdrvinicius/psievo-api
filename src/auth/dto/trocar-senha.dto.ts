import { IsString, IsNotEmpty, MinLength } from 'class-validator';

export class TrocarSenhaDto {
  @IsString()
  @IsNotEmpty({ message: 'O token é obrigatório' })
  token: string;

  @IsString()
  @MinLength(8, { message: 'A senha deve ter no mínimo 8 caracteres' })
  novaSenha: string;
}