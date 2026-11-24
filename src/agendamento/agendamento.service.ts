import { Injectable, NotFoundException, ForbiddenException, ConflictException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { DisponibilidadeService } from '../disponibilidade/disponibilidade.service';

@Injectable()
export class AgendamentoService {
  constructor(
    private readonly db: DatabaseService,
    private readonly disponibilidadeService: DisponibilidadeService,
  ) {}

  async horariosDisponiveis(
    idUsuario: string,
    idProfissional: string,
    data: string,
  ): Promise<any[]> {
    // 1. traduz o usuario logado -> id do paciente
    const pacienteResult = await this.db.query(
      `SELECT id FROM paciente WHERE id_usuario = $1`,
      [idUsuario],
    );
    const paciente = pacienteResult.rows[0];
    if (!paciente) {
      throw new NotFoundException('Paciente não encontrado');
    }

    // 2. confere que o paciente tem vinculo ATIVO com esse profissional
    const vinculoResult = await this.db.query(
      `SELECT id FROM vinculo
       WHERE id_paciente = $1 AND id_profissional = $2 AND status = 'ATIVO'`,
      [paciente.id, idProfissional],
    );
    if (!vinculoResult.rows[0]) {
      throw new ForbiddenException('Você não tem vínculo ativo com este profissional');
    }

    // 3. reusa a logica de disponibilidade para gerar os horarios do dia
    return this.disponibilidadeService.horariosDoDia(idProfissional, data);
  }


    async criar(
    idUsuario: string,
    dados: { idProfissional: string; data: string; horaInicio: string; horaFim: string },
  ): Promise<any> {
    // 1. traduz o usuario logado -> id do paciente
    const pacienteResult = await this.db.query(
      `SELECT id FROM paciente WHERE id_usuario = $1`,
      [idUsuario],
    );
    const paciente = pacienteResult.rows[0];
    if (!paciente) {
      throw new NotFoundException('Paciente não encontrado');
    }

    // 2. confere vinculo ATIVO com o profissional
    const vinculoResult = await this.db.query(
      `SELECT id FROM vinculo
       WHERE id_paciente = $1 AND id_profissional = $2 AND status = 'ATIVO'`,
      [paciente.id, dados.idProfissional],
    );
    if (!vinculoResult.rows[0]) {
      throw new ForbiddenException('Você não tem vínculo ativo com este profissional');
    }

    // 3. confere que o horario esta REALMENTE disponivel (reusa a logica do dia)
    const horarios = await this.disponibilidadeService.horariosDoDia(
      dados.idProfissional,
      dados.data,
    );
    const slot = horarios.find((h) => h.hora_inicio === dados.horaInicio);
    if (!slot) {
      throw new BadRequestException('Horário inválido para esse dia');
    }
    if (!slot.disponivel) {
      throw new ConflictException('Este horário não está mais disponível');
    }

    // 4. cria o agendamento (status AGENDADO = pendente)
    try {
      const resultado = await this.db.query(
        `INSERT INTO agendamento (id_profissional, id_paciente, data, hora_inicio, hora_fim)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, data::text, hora_inicio, hora_fim, status`,
        [dados.idProfissional, paciente.id, dados.data, dados.horaInicio, dados.horaFim],
      );
      return resultado.rows[0];
    } catch (erro: any) {
      // se dois pacientes clicaram ao mesmo tempo, o indice unico barra o segundo
      if (erro?.code === '23505') {
        throw new ConflictException('Este horário acabou de ser ocupado');
      }
      throw erro;
    }
  }


    async responder(
    idUsuario: string,
    idAgendamento: string,
    acao: 'CONFIRMAR' | 'RECUSAR',
  ): Promise<any> {
    // 1. traduz o usuario logado -> id do profissional
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const profissional = profResult.rows[0];
    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado');
    }

    // 2. busca o agendamento e confere que é desse profissional e esta PENDENTE
    const agendResult = await this.db.query(
      `SELECT id, status FROM agendamento
       WHERE id = $1 AND id_profissional = $2`,
      [idAgendamento, profissional.id],
    );
    const agendamento = agendResult.rows[0];
    if (!agendamento) {
      throw new NotFoundException('Agendamento não encontrado');
    }
    if (agendamento.status !== 'AGENDADO') {
      throw new ConflictException('Este agendamento já foi respondido');
    }

    // 3. define o novo status e atualiza
    const novoStatus = acao === 'CONFIRMAR' ? 'CONFIRMADO' : 'CANCELADO';
    const resultado = await this.db.query(
      `UPDATE agendamento SET status = $1 WHERE id = $2
       RETURNING id, data::text, hora_inicio, status`,
      [novoStatus, idAgendamento],
    );
    return resultado.rows[0];
  }


    async pendentes(idUsuario: string): Promise<any[]> {
    // 1. traduz o usuario logado -> id do profissional
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const profissional = profResult.rows[0];
    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado');
    }

    // 2. lista os agendamentos PENDENTES (AGENDADO) com o nome do paciente
    const resultado = await this.db.query(
      `SELECT a.id, a.data::text, a.hora_inicio, a.hora_fim, p.nome AS nome_paciente
       FROM agendamento a
       JOIN paciente p ON p.id = a.id_paciente
       WHERE a.id_profissional = $1 AND a.status = 'AGENDADO'
       ORDER BY a.data, a.hora_inicio`,
      [profissional.id],
    );
    return resultado.rows;
  }


}