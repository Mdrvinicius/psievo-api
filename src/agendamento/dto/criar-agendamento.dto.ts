import { IsOptional, IsUUID, Matches } from 'class-validator';   // <-- MUDOU (entrou o IsOptional)

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

export class CriarAgendamentoDto {
  @IsUUID('4', { message: 'id do profissional inválido' })
  idProfissional: string;

  @Matches(DATA, { message: 'Data inválida (use AAAA-MM-DD)' })
  data: string;

  @Matches(HORA, { message: 'Hora de início inválida (use HH:mm)' })
  horaInicio: string;

  @Matches(HORA, { message: 'Hora de fim inválida (use HH:mm)' })
  horaFim: string;

  @IsOptional()   // <-- NOVO
  @IsUUID('4', { message: 'id da clínica inválido' })   // <-- NOVO
  idClinica?: string;   // <-- NOVO
}