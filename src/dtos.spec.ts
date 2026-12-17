import { validate } from 'class-validator';

import { CriarAgendamentoDto } from './agendamento/dto/criar-agendamento.dto';
import { ReagendarAgendamentoDto } from './agendamento/dto/reagendar-agendamento.dto';
import { ResponderAgendamentoDto } from './agendamento/dto/responder-agendamento.dto';
import { ResponderSolicitacaoDto } from './agendamento/dto/responder-solicitacao.dto';
import { CadastrarClinicaDto } from './auth/dto/cadastrar-clinica.dto';
import { CadastrarPacienteDto } from './auth/dto/cadastrar-paciente.dto';
import { CadastrarProfissionalDto } from './auth/dto/cadastrar-profissional.dto';
import { DadosAcessoDto } from './auth/dto/dados-acesso.dto';
import { RecuperarSenhaDto } from './auth/dto/recuperar-senha.dto';
import { TrocarSenhaDto } from './auth/dto/trocar-senha.dto';
import { AvisoDto } from './aviso/dto/aviso.dto';
import { AtribuirProfissionalDto } from './clinica/dto/atribuir-profissional.dto';
import { AtualizarStatusPagamentoDto as AtualizarStatusClinicaDto } from './clinica/dto/atualizar-status-pagamento.dto';
import { BuscarClinicasDto } from './clinica/dto/buscar-clinicas.dto';
import { DefinirValorConsultaDto as DefinirValorClinicaDto } from './clinica/dto/definir-valor-consulta.dto';
import { ListarPacientesDto } from './clinica/dto/listar-pacientes.dto';
import { ResponderVinculoClinicaDto } from './clinica/dto/responder-vinculo-clinica.dto';
import { SolicitarVinculoClinicaDto } from './clinica/dto/solicitar-vinculo-clinica.dto';
import { EditarSlotDto } from './disponibilidade/dto/editar-slot.dto';
import { SalvarDisponibilidadeDto } from './disponibilidade/dto/salvar-disponibilidade.dto';
import { AtualizarStatusPagamentoDto as AtualizarStatusProfDto } from './profissional/dto/atualizar-status-pagamento.dto';
import { BuscarProfissionaisDto } from './profissional/dto/buscar-profissionais.dto';
import { CriarPacienteGeradoDto } from './profissional/dto/criar-paciente-gerado.dto';
import { DefinirValorConsultaDto as DefinirValorProfDto } from './profissional/dto/definir-valor-consulta.dto';
import { CriarEvolucaoDto } from './prontuario/dto/criar-evolucao.dto';
import { EditarEvolucaoDto } from './prontuario/dto/editar-evolucao.dto';
import { ResponderVinculoDto } from './vinculo/dto/responder-vinculo.dto';
import { SituacaoVinculoDto } from './vinculo/dto/situacao-vinculo.dto';
import { SolicitarVinculoDto } from './vinculo/dto/solicitar-vinculo.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

function montar<T extends object>(Classe: new () => T, dados: Partial<T>): T {
  return Object.assign(new Classe(), dados);
}

describe('DTOs - caminho valido (0 erros)', () => {
  it.each([
    [CriarAgendamentoDto, { idProfissional: UUID, data: '2026-05-10', horaInicio: '09:00', horaFim: '10:00', idClinica: UUID }],
    [ReagendarAgendamentoDto, { data: '2026-05-10', horaInicio: '09:00', horaFim: '10:00' }],
    [ResponderAgendamentoDto, { acao: 'CONFIRMAR' }],
    [ResponderSolicitacaoDto, { acao: 'ACEITAR' }],
    [CadastrarClinicaDto, { nome: 'Clinica', email: 'c@c.com', senha: 'senha1234', nomeClinica: 'Clinica X', cnpj: '11222333000181', telefoneClinica: '81999999999' }],
    [CadastrarPacienteDto, { nome: 'Paciente', email: 'p@p.com', senha: 'senha1234', cpf: '52998224725', data_nascimento: '2000-01-01', telefone: '81999999999' }],
    [CadastrarProfissionalDto, { nome: 'Prof', email: 'x@x.com', senha: 'senha1234', cpf: '52998224725', profissao: 'PSICOLOGO', registro: 'CRP-1234' }],
    [CadastrarProfissionalDto, { nome: 'Psi', email: 'y@y.com', senha: 'senha1234', cpf: '52998224725', profissao: 'PSIQUIATRA', registro: 'CRM-1', rqe: 'RQE-9' }],
    [DadosAcessoDto, { nome: 'Fulano', email: 'f@f.com', senha: 'senha1234' }],
    [RecuperarSenhaDto, { email: 'f@f.com' }],
    [TrocarSenhaDto, { token: 'tok', novaSenha: 'senha1234' }],
    [AvisoDto, { titulo: 'Aviso', conteudo: 'Texto do aviso' }],
    [AtribuirProfissionalDto, { idProfissional: UUID }],
    [AtualizarStatusClinicaDto, { acao: 'PAGAR' }],
    [BuscarClinicasDto, { nome: 'abc' }],
    [DefinirValorClinicaDto, { valor: 150.5 }],
    [ListarPacientesDto, { status: 'ATIVO', busca: 'joao' }],
    [ResponderVinculoClinicaDto, { acao: 'ACEITAR' }],
    [SolicitarVinculoClinicaDto, { idClinica: UUID }],
    [EditarSlotDto, { data: '2026-05-10', horaInicio: '09:00', horaFim: '10:00', acao: 'FECHAR' }],
    [SalvarDisponibilidadeDto, { dias: ['SEG', 'TER'], horaInicio: '08:00', horaFim: '17:00', duracaoSessao: 50, intervalo: 10, repeteSemanalmente: true, almocoInicio: '12:00', almocoFim: '13:00' }],
    [AtualizarStatusProfDto, { acao: 'CANCELAR' }],
    [BuscarProfissionaisDto, { nome: 'ana', profissao: 'PSICOLOGO' }],
    [CriarPacienteGeradoDto, { nome: 'Novo', cpf: '12345678901', dataNascimento: '2001-02-03', telefone: '81988887777' }],
    [DefinirValorProfDto, { valor: 200 }],
    [CriarEvolucaoDto, { conteudo: 'evolucao', idAgendamento: UUID }],
    [EditarEvolucaoDto, { conteudo: 'nova evolucao' }],
    [ResponderVinculoDto, { acao: 'ACEITAR' }],
    [SituacaoVinculoDto, { acao: 'INATIVAR' }],
    [SolicitarVinculoDto, { idProfissional: UUID }],
  ])('%p aceita payload valido', async (Classe: any, dados: any) => {
    const erros = await validate(montar(Classe, dados));
    expect(erros).toHaveLength(0);
  });
});

describe('DTOs - caminho invalido (gera erro)', () => {
  it.each([
    [CriarAgendamentoDto, { idProfissional: 'nao-uuid', data: '10/05/2026', horaInicio: '9h', horaFim: '25:00' }],
    [ReagendarAgendamentoDto, { data: 'x', horaInicio: 'y', horaFim: 'z' }],
    [ResponderAgendamentoDto, { acao: 'TALVEZ' }],
    [ResponderSolicitacaoDto, { acao: 'TALVEZ' }],
    [CadastrarClinicaDto, { nome: '', email: 'invalido', senha: '123', nomeClinica: '', cnpj: '000' }],
    [CadastrarPacienteDto, { nome: '', email: 'invalido', senha: '123', cpf: '000', data_nascimento: 'ontem', telefone: '' }],
    [CadastrarProfissionalDto, { nome: 'Psi', email: 'y@y.com', senha: 'senha1234', cpf: '52998224725', profissao: 'PSIQUIATRA', registro: 'CRM-1' }],
    [DadosAcessoDto, { nome: '', email: 'x', senha: '1' }],
    [RecuperarSenhaDto, { email: 'nao-email' }],
    [TrocarSenhaDto, { token: '', novaSenha: '123' }],
    [AvisoDto, { titulo: '', conteudo: '' }],
    [AtribuirProfissionalDto, { idProfissional: 'x' }],
    [AtualizarStatusClinicaDto, { acao: 'X' }],
    [DefinirValorClinicaDto, { valor: -5 }],
    [ListarPacientesDto, { status: 'OUTRO' }],
    [ResponderVinculoClinicaDto, { acao: 'X' }],
    [SolicitarVinculoClinicaDto, { idClinica: 'x' }],
    [EditarSlotDto, { data: 'x', horaInicio: 'y', horaFim: 'z', acao: 'X' }],
    [SalvarDisponibilidadeDto, { dias: [], horaInicio: 'x', horaFim: 'y', duracaoSessao: 0, intervalo: -1, repeteSemanalmente: 'nao' }],
    [AtualizarStatusProfDto, { acao: 'X' }],
    [BuscarProfissionaisDto, { profissao: 'DENTISTA' }],
    [CriarPacienteGeradoDto, { nome: '', cpf: 'abc', dataNascimento: 'x', telefone: '' }],
    [DefinirValorProfDto, { valor: 0 }],
    [CriarEvolucaoDto, { conteudo: '' }],
    [EditarEvolucaoDto, { conteudo: '' }],
    [ResponderVinculoDto, { acao: 'X' }],
    [SituacaoVinculoDto, { acao: 'X' }],
    [SolicitarVinculoDto, { idProfissional: 'x' }],
  ])('%p rejeita payload invalido', async (Classe: any, dados: any) => {
    const erros = await validate(montar(Classe, dados));
    expect(erros.length).toBeGreaterThan(0);
  });
});
