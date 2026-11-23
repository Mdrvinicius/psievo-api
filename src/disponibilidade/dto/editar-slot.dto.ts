import { Matches, IsIn } from 'class-validator';

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;   // "YYYY-MM-DD"

export class EditarSlotDto {
  @Matches(DATA, { message: 'Data inválida (use AAAA-MM-DD)' })
  data: string;

  @Matches(HORA, { message: 'Hora de início inválida (use HH:mm)' })
  horaInicio: string;

  @Matches(HORA, { message: 'Hora de fim inválida (use HH:mm)' })
  horaFim: string;

  @IsIn(['FECHAR', 'LIBERAR'], { message: 'A ação deve ser FECHAR ou LIBERAR' })
 acao: 'FECHAR' | 'LIBERAR'; 
}