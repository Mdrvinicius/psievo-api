import { IsString, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class CriarEvolucaoDto {
  @IsString()
  @IsNotEmpty({ message: 'A evolução não pode ficar vazia' })
  conteudo: string;

  @IsOptional()
  @IsUUID('4', { message: 'Atendimento inválido' })
  idAgendamento?: string;
}