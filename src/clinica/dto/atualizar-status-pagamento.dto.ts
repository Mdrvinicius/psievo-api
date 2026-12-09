import { IsIn } from 'class-validator';

export class AtualizarStatusPagamentoDto {
  @IsIn(['PAGAR', 'CANCELAR', 'REEMBOLSAR'], { message: 'Ação inválida' })
  acao: 'PAGAR' | 'CANCELAR' | 'REEMBOLSAR';
}