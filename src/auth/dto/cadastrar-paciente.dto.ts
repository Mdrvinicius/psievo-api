import { IsString, IsNotEmpty, Length, IsDateString } from 'class-validator';
import { DadosAcessoDto } from './dados-acesso.dto';

export class CadastrarPacienteDto extends DadosAcessoDto {
  @IsString()
  @Length(11, 11)
  cpf: string;

  @IsDateString()
  data_nascimento: string;

  @IsString()
  @IsNotEmpty()
  telefone: string;
}