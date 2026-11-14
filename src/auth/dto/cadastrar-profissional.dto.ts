import { IsString, IsIn, IsOptional, IsNotEmpty, ValidateIf
} from 'class-validator';
import { DadosAcessoDto } from './dados-acesso.dto';
import { IsCPF } from '../../common/documento.validators' 

export class CadastrarProfissionalDto extends DadosAcessoDto {   

  @IsCPF({ message: 'CPF inválido' })     // <-- MUDOU (substituiu @IsString + @Length)
  cpf: string;

  @IsIn(['PSICOLOGO', 'PSIQUIATRA'])
  profissao: string;

  @IsString()
  @IsNotEmpty({ message: 'O registro no conselho é obrigatório' })
  registro: string;

  @ValidateIf((o) => o.profissao === 'PSIQUIATRA')                      // <-- MUDOU (antes era @IsOptional)
  @IsNotEmpty({ message: 'O RQE é obrigatório para psiquiatra' })        // <-- NOVO
  @IsString({ message: 'O RQE deve ser um texto' })
  rqe?: string;

  @IsOptional()
  @IsString({ message: 'O telefone deve ser um texto' })
  telefone?: string;
}