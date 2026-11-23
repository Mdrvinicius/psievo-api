import {
  IsArray,
  ArrayNotEmpty,
  IsIn,
  IsInt,
  Min,
  Matches,
  IsBoolean,
  IsOptional,
} from 'class-validator';

const DIAS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB', 'DOM'];
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;   // formato "HH:mm" (00:00 a 23:59)

export class SalvarDisponibilidadeDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'Selecione ao menos um dia' })
  @IsIn(DIAS, { each: true, message: 'Dia inválido' })
  dias: string[];

  @Matches(HORA, { message: 'Hora de início inválida (use HH:mm)' })
  horaInicio: string;

  @Matches(HORA, { message: 'Hora de fim inválida (use HH:mm)' })
  horaFim: string;

  @IsInt()
  @Min(1, { message: 'A duração da sessão deve ser maior que zero' })
  duracaoSessao: number;

  @IsInt()
  @Min(0, { message: 'O intervalo não pode ser negativo' })
  intervalo: number;

  @IsBoolean()
  repeteSemanalmente: boolean;

  @IsOptional()
  @Matches(HORA, { message: 'Hora de início do almoço inválida (use HH:mm)' })
  almocoInicio?: string;

  @IsOptional()
  @Matches(HORA, { message: 'Hora de fim do almoço inválida (use HH:mm)' })
  almocoFim?: string;
}