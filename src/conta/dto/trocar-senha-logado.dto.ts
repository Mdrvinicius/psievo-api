import { IsString, MinLength } from 'class-validator';

export class TrocarSenhaLogadoDto {
  @IsString()
  senhaAtual: string;

  @IsString()
  @MinLength(8)
  novaSenha: string;
}