import { IsIn } from 'class-validator';

export class ResponderVinculoDto {
  @IsIn(['ACEITAR', 'RECUSAR'], { message: 'A ação deve ser ACEITAR ou RECUSAR' })
  acao: string;
}