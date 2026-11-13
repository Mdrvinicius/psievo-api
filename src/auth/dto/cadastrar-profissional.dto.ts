import {
  IsString,
  IsIn,
  IsOptional,
  IsNotEmpty,
  Length,
} from 'class-validator';
import { DadosAcessoDto } from './dados-acesso.dto';          // <-- NOVO

export class CadastrarProfissionalDto extends DadosAcessoDto {   // <-- MUDOU (agora herda do base)
  @IsString()
  @Length(11, 11)
  cpf: string;

  @IsIn(['PSICOLOGO', 'PSIQUIATRA'])
  profissao: string;

  @IsString()
  @IsNotEmpty()
  registro: string;

  @IsOptional()
  @IsString()
  rqe?: string;

  @IsOptional()
  @IsString()
  telefone?: string;
}