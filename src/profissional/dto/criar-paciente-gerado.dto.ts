import { IsString, IsNotEmpty, Matches } from 'class-validator';

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const CPF = /^\d{11}$/;

export class CriarPacienteGeradoDto {
  @IsString()
  @IsNotEmpty({ message: 'O nome é obrigatório' })
  nome: string;

  @Matches(CPF, { message: 'CPF inválido (use 11 dígitos, só números)' })
  cpf: string;

  @Matches(DATA, { message: 'Data de nascimento inválida (use AAAA-MM-DD)' })
  dataNascimento: string;

  @IsString()
  @IsNotEmpty({ message: 'O telefone é obrigatório' })
  telefone: string;
}