import { IsIn } from 'class-validator';

export class ResponderSolicitacaoDto {
  @IsIn(['ACEITAR', 'RECUSAR'], { message: 'Ação inválida' })
  acao: 'ACEITAR' | 'RECUSAR';
}