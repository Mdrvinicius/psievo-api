import { IsNumber, IsPositive } from 'class-validator';

export class DefinirValorConsultaDto {
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Valor inválido (use no máximo 2 casas decimais)' })
  @IsPositive({ message: 'O valor deve ser maior que zero' })
  valor: number;
}