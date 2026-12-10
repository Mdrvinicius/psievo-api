import { IsString, IsNotEmpty } from 'class-validator';

export class EditarEvolucaoDto {
  @IsString()
  @IsNotEmpty({ message: 'A evolução não pode ficar vazia' })
  conteudo: string;
}