import { IsUUID } from 'class-validator';

export class SolicitarVinculoClinicaDto {
  @IsUUID('4', { message: 'id da clínica inválido' })
  idClinica: string;
}