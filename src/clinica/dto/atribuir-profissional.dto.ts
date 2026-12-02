import { IsUUID } from 'class-validator';

export class AtribuirProfissionalDto {
  @IsUUID('4', { message: 'id do profissional inválido' })
  idProfissional: string;
}