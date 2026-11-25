import { IsIn } from 'class-validator';

export class ResponderVinculoClinicaDto {
  @IsIn(['ACEITAR', 'RECUSAR'], { message: 'A ação deve ser ACEITAR ou RECUSAR' })
  acao: 'ACEITAR' | 'RECUSAR';
}