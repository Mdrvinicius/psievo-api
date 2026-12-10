import { Matches } from 'class-validator';

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

export class ReagendarAgendamentoDto {
  @Matches(DATA, { message: 'Data inválida (use AAAA-MM-DD)' })
  data: string;

  @Matches(HORA, { message: 'Hora de início inválida (use HH:mm)' })
  horaInicio: string;

  @Matches(HORA, { message: 'Hora de fim inválida (use HH:mm)' })
  horaFim: string;
}