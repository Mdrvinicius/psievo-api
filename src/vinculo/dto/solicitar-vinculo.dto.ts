import { IsUUID } from 'class-validator';

export class SolicitarVinculoDto {
  @IsUUID('4', { message: 'id do profissional inválido' })
  idProfissional: string;
}