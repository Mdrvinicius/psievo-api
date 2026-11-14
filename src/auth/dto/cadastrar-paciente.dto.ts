import { IsString, IsNotEmpty, IsDateString } from 'class-validator';
import { DadosAcessoDto } from './dados-acesso.dto';
import { IsCPF } from '../../common/documento.validators';

export class CadastrarPacienteDto extends DadosAcessoDto {
  
  @IsCPF({ message: 'CPF inválido' })     // <-- MUDOU (substituiu @IsString + @Length)
  cpf: string;

  @IsDateString({}, { message: 'A data de nascimento deve estar no formato AAAA-MM-DD' })
  data_nascimento: string;

  @IsString()
  @IsNotEmpty({ message: 'O telefone é obrigatório' })
  telefone: string;
}