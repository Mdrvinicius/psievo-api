import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { DadosAcessoDto } from './dados-acesso.dto';
import { IsCNPJ } from '../../common/documento.validators';

export class CadastrarClinicaDto extends DadosAcessoDto {
  @IsString()
  @IsNotEmpty({ message: 'O nome da clínica é obrigatório' })
  nomeClinica: string;

  @IsCNPJ({ message: 'CNPJ inválido' })     // <-- MUDOU (substituiu @IsString + @Length)
  cnpj: string;

  @IsOptional()
  @IsString({ message: 'O telefone deve ser um texto' })
  telefoneClinica?: string;
}