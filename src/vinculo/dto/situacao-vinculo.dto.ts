import { IsIn } from 'class-validator';

export class SituacaoVinculoDto {
  @IsIn(['INATIVAR', 'REATIVAR'], { message: 'A ação deve ser INATIVAR ou REATIVAR' })
  acao: string;
}