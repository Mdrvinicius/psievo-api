import { IsIn } from 'class-validator';

export class ResponderAgendamentoDto {
  @IsIn(['CONFIRMAR', 'RECUSAR'], { message: 'A ação deve ser CONFIRMAR ou RECUSAR' })
  acao: 'CONFIRMAR' | 'RECUSAR';
}