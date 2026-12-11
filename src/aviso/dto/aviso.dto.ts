import { IsString, IsNotEmpty } from 'class-validator';

export class AvisoDto {
  @IsString()
  @IsNotEmpty({ message: 'O título é obrigatório' })
  titulo: string;

  @IsString()
  @IsNotEmpty({ message: 'O conteúdo é obrigatório' })
  conteudo: string;
}