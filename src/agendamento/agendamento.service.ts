import { Injectable, NotFoundException, ForbiddenException, ConflictException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { DisponibilidadeService } from '../disponibilidade/disponibilidade.service';

@Injectable()
export class AgendamentoService {
  constructor(
    private readonly db: DatabaseService,
    private readonly disponibilidadeService: DisponibilidadeService,
  ) {}

  private async validarAcesso(
  idPaciente: string,
  idProfissional: string,
  idClinica: string | null,
): Promise<void> {
  if (idClinica === null) {
    // contexto AUTONOMO -> precisa de vinculo direto ATIVO
    const vinculoResult = await this.db.query(
      `SELECT id FROM vinculo
       WHERE id_paciente = $1 AND id_profissional = $2 AND status = 'ATIVO'`,
      [idPaciente, idProfissional],
    );
    if (!vinculoResult.rows[0]) {
      throw new ForbiddenException('Você não tem vínculo ativo com este profissional');
    }
  } else {
    // contexto CLINICA -> precisa de atribuicao ATIVA para o trio
    const atribuicaoResult = await this.db.query(
      `SELECT id FROM atribuicao
       WHERE id_paciente = $1 AND id_profissional = $2 AND id_clinica = $3 AND ativo = true`,
      [idPaciente, idProfissional, idClinica],
    );
    if (!atribuicaoResult.rows[0]) {
      throw new ForbiddenException('Você não tem acesso a este profissional por esta clínica');
    }
  }
}

  async horariosDisponiveis(
    idUsuario: string,
    idProfissional: string,
    data: string,
    idClinica: string | null, 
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

    await this.validarAcesso(paciente.id, idProfissional, idClinica);

    // 3. reusa a logica de disponibilidade para gerar os horarios do dia
    return this.disponibilidadeService.horariosDoDia(idProfissional, data);
  }


    async criar(
  idUsuario: string,
  dados: { idProfissional: string; data: string; horaInicio: string; horaFim: string; idClinica?: string },   // <-- MUDOU (ganhou idClinica opcional)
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

  // normaliza o contexto: vazio/ausente vira null (= autonomo)   // <-- NOVO
  const idClinica = dados.idClinica || null;   // <-- NOVO

  // 2. valida acesso: vinculo direto OU atribuicao de clinica   // <-- MUDOU (saiu a query de vinculo inline)
  await this.validarAcesso(paciente.id, dados.idProfissional, idClinica);   // <-- NOVO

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
      `INSERT INTO agendamento (id_profissional, id_paciente, id_clinica, data, hora_inicio, hora_fim)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, data::text, hora_inicio, hora_fim, status`,
      [dados.idProfissional, paciente.id, idClinica, dados.data, dados.horaInicio, dados.horaFim],   // <-- MUDOU (entrou o idClinica no $3)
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

    async agendaDoProfissional(idUsuario: string, data?: string): Promise<any[]> {
    // 1. traduz o usuario logado -> id do profissional
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const profissional = profResult.rows[0];
    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado');
    }

    // 2. monta o filtro de data dinamicamente
    const condicoes: string[] = [
      `a.id_profissional = $1`,
      `a.status IN ('AGENDADO', 'CONFIRMADO', 'REALIZADO')`,
    ];
    const valores: any[] = [profissional.id];
    let i = 2;

    if (data) {
      // dia especifico
      condicoes.push(`a.data = $${i}`);
      valores.push(data);
      i++;
    } else {
      // sem filtro: de hoje pra frente
      condicoes.push(`a.data >= CURRENT_DATE`);
    }

    // 3. busca, com o nome do paciente e o nome da clinica (ou "Autonomo")
    const sql = `
      SELECT
        a.id,
        a.data::text,
        a.hora_inicio,
        a.hora_fim,
        a.status,
        p.nome AS nome_paciente,
        c.nome AS nome_clinica
      FROM agendamento a
      JOIN paciente p ON p.id = a.id_paciente
      LEFT JOIN clinica c ON c.id = a.id_clinica
      WHERE ${condicoes.join(' AND ')}
      ORDER BY a.data, a.hora_inicio
    `;
    const resultado = await this.db.query(sql, valores);

    // 4. "Autonomo" quando nao veio de clinica
    return resultado.rows.map((r) => ({
      ...r,
      origem: r.nome_clinica ?? 'Autônomo',
    }));
  }

  async realizar(idUsuario: string, idAgendamento: string): Promise<any> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional (igual ao responder)
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. busca o agendamento e confere que é desse profissional.
  //    (data > CURRENT_DATE) AS futura -> o banco ja diz se a consulta e do futuro
  const agendResult = await this.db.query(
    `SELECT id, id_clinica, id_paciente, status, (data > CURRENT_DATE) AS futura
     FROM agendamento
     WHERE id = $1 AND id_profissional = $2`,
    [idAgendamento, profissional.id],
  );
  const agendamento = agendResult.rows[0];
  if (!agendamento) {
    throw new NotFoundException('Agendamento não encontrado');
  }

  // 3. so da pra realizar uma consulta ATIVA (ainda nao fechada)
  if (agendamento.status !== 'AGENDADO' && agendamento.status !== 'CONFIRMADO') {
    throw new ConflictException('Esta consulta não pode ser marcada como realizada');
  }

  // 4. nao da pra realizar consulta do futuro
  if (agendamento.futura) {
    throw new BadRequestException('Não é possível realizar uma consulta futura');
  }

  // 5. descobre o valor no vinculo certo (o "retrato" que vai ser congelado).
  //    clinica -> paciente_clinica ; autonomo -> vinculo
  let valor: string | null = null;
  if (agendamento.id_clinica) {
    const r = await this.db.query(
      `SELECT valor_consulta FROM paciente_clinica
       WHERE id_paciente = $1 AND id_clinica = $2`,
      [agendamento.id_paciente, agendamento.id_clinica],
    );
    valor = r.rows[0]?.valor_consulta ?? null;
  } else {
    const r = await this.db.query(
      `SELECT valor_consulta FROM vinculo
       WHERE id_paciente = $1 AND id_profissional = $2`,
      [agendamento.id_paciente, profissional.id],
    );
    valor = r.rows[0]?.valor_consulta ?? null;
  }
  if (valor === null) {
    throw new BadRequestException('Defina o valor da consulta antes de marcá-la como realizada');
  }

  // 6. transacao: marca REALIZADO + grava o valor congelado + cria o pagamento PENDENTE
  const client = await this.db.getClient();
  try {
    await client.query('BEGIN');

    const upd = await client.query(
      `UPDATE agendamento SET status = 'REALIZADO', valor = $1
       WHERE id = $2
       RETURNING id, data::text, hora_inicio, hora_fim, status, valor`,
      [valor, idAgendamento],
    );

    await client.query(
      `INSERT INTO pagamento (id_clinica, id_agendamento, id_paciente, valor)
       VALUES ($1, $2, $3, $4)`,
      [agendamento.id_clinica, idAgendamento, agendamento.id_paciente, valor],
    );

    await client.query('COMMIT');
    return upd.rows[0];
  } catch (erro) {
    await client.query('ROLLBACK');
    throw erro;
  } finally {
    client.release();
  }
}

async faltar(idUsuario: string, idAgendamento: string): Promise<any> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. busca o agendamento e confere que é desse profissional
  const agendResult = await this.db.query(
    `SELECT id, id_clinica, id_paciente, status, (data > CURRENT_DATE) AS futura
     FROM agendamento
     WHERE id = $1 AND id_profissional = $2`,
    [idAgendamento, profissional.id],
  );
  const agendamento = agendResult.rows[0];
  if (!agendamento) {
    throw new NotFoundException('Agendamento não encontrado');
  }

  // 3. so da pra marcar falta numa consulta ATIVA (ainda nao fechada)
  if (agendamento.status !== 'AGENDADO' && agendamento.status !== 'CONFIRMADO') {
    throw new ConflictException('Esta consulta não pode ser marcada como falta');
  }

  // 4. nao da pra registrar falta de consulta futura
  if (agendamento.futura) {
    throw new BadRequestException('Não é possível registrar falta de uma consulta futura');
  }

  // 5. descobre o valor no vinculo certo (a falta cobra, entao precisa do valor)
  let valor: string | null = null;
  if (agendamento.id_clinica) {
    const r = await this.db.query(
      `SELECT valor_consulta FROM paciente_clinica
       WHERE id_paciente = $1 AND id_clinica = $2`,
      [agendamento.id_paciente, agendamento.id_clinica],
    );
    valor = r.rows[0]?.valor_consulta ?? null;
  } else {
    const r = await this.db.query(
      `SELECT valor_consulta FROM vinculo
       WHERE id_paciente = $1 AND id_profissional = $2`,
      [agendamento.id_paciente, profissional.id],
    );
    valor = r.rows[0]?.valor_consulta ?? null;
  }
  if (valor === null) {
    throw new BadRequestException('Defina o valor da consulta antes de registrar a falta');
  }

  // 6. transacao: marca FALTA + grava o valor + cria o pagamento PENDENTE (a falta cobra)
  const client = await this.db.getClient();
  try {
    await client.query('BEGIN');

    const upd = await client.query(
      `UPDATE agendamento SET status = 'FALTA', valor = $1
       WHERE id = $2
       RETURNING id, data::text, hora_inicio, hora_fim, status, valor`,
      [valor, idAgendamento],
    );

    await client.query(
      `INSERT INTO pagamento (id_clinica, id_agendamento, id_paciente, valor)
       VALUES ($1, $2, $3, $4)`,
      [agendamento.id_clinica, idAgendamento, agendamento.id_paciente, valor],
    );

    await client.query('COMMIT');
    return upd.rows[0];
  } catch (erro) {
    await client.query('ROLLBACK');
    throw erro;
  } finally {
    client.release();
  }
}

async cancelar(idUsuario: string, idAgendamento: string): Promise<any> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. busca o agendamento e confere que é desse profissional
  const agendResult = await this.db.query(
    `SELECT id, status FROM agendamento
     WHERE id = $1 AND id_profissional = $2`,
    [idAgendamento, profissional.id],
  );
  const agendamento = agendResult.rows[0];
  if (!agendamento) {
    throw new NotFoundException('Agendamento não encontrado');
  }

  // 3. so cancela uma consulta ainda ABERTA (AGENDADO ou CONFIRMADO).
  //    se ja foi realizada/faltou/cancelada, nao deixa.
  if (agendamento.status !== 'AGENDADO' && agendamento.status !== 'CONFIRMADO') {
    throw new ConflictException('Esta consulta não pode ser cancelada');
  }

  // 4. cancela. o indice parcial idx_agendamento_slot_ativo ignora CANCELADO,
  //    entao o horario volta a ficar livre pra reagendar.
  const resultado = await this.db.query(
    `UPDATE agendamento SET status = 'CANCELADO'
     WHERE id = $1
     RETURNING id, data::text, hora_inicio, hora_fim, status`,
    [idAgendamento],
  );
  return resultado.rows[0];
}


async reagendar(   // <-- NOVO (metodo inteiro)
  idUsuario: string,
  idAgendamento: string,
  dados: { data: string; horaInicio: string; horaFim: string },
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

  // 2. busca a consulta ANTIGA e confere que é desse profissional
  const agendResult = await this.db.query(
    `SELECT id, id_clinica, id_paciente, status
     FROM agendamento
     WHERE id = $1 AND id_profissional = $2`,
    [idAgendamento, profissional.id],
  );
  const antiga = agendResult.rows[0];
  if (!antiga) {
    throw new NotFoundException('Agendamento não encontrado');
  }

  // 3. so reagenda uma consulta ABERTA (AGENDADO ou CONFIRMADO)
  if (antiga.status !== 'AGENDADO' && antiga.status !== 'CONFIRMADO') {
    throw new ConflictException('Esta consulta não pode ser reagendada');
  }

  // 4. confere que o NOVO horario esta disponivel (mesma logica do criar)
  const horarios = await this.disponibilidadeService.horariosDoDia(
    profissional.id,
    dados.data,
  );
  const slot = horarios.find((h) => h.hora_inicio === dados.horaInicio);
  if (!slot) {
    throw new BadRequestException('Horário inválido para esse dia');
  }
  if (!slot.disponivel) {
    throw new ConflictException('Este horário não está mais disponível');
  }

  // 5. transacao: antiga vira REAGENDADO + cria a nova (CONFIRMADO) ligada a ela
  const client = await this.db.getClient();
  try {
    await client.query('BEGIN');

    // 5a. a antiga vira REAGENDADO (libera o slot dela e deixa o rastro)
    await client.query(
      `UPDATE agendamento SET status = 'REAGENDADO' WHERE id = $1`,
      [idAgendamento],
    );

    // 5b. cria a nova no horario novo, MESMO contexto, apontando pra antiga
    const nova = await client.query(
      `INSERT INTO agendamento
         (id_clinica, id_profissional, id_paciente, data, hora_inicio, hora_fim, status, reagendado_de)
       VALUES ($1, $2, $3, $4, $5, $6, 'CONFIRMADO', $7)
       RETURNING id, data::text, hora_inicio, hora_fim, status, reagendado_de`,
      [antiga.id_clinica, profissional.id, antiga.id_paciente, dados.data, dados.horaInicio, dados.horaFim, idAgendamento],
    );

    await client.query('COMMIT');
    return nova.rows[0];
  } catch (erro: any) {
    await client.query('ROLLBACK');
    // se alguem pegou o horario entre a checagem e o insert, o indice unico barra
    if (erro?.code === '23505') {
      throw new ConflictException('Este horário acabou de ser ocupado');
    }
    throw erro;
  } finally {
    client.release();
  }
}

async meusHorarios(idUsuario: string, data: string, ignorar?: string): Promise<any[]> {   // <-- NOVO (metodo inteiro)
  // 1. traduz o usuario logado -> id do profissional (e a propria agenda dele)
  const profResult = await this.db.query(
    `SELECT id FROM profissional WHERE id_usuario = $1`,
    [idUsuario],
  );
  const profissional = profResult.rows[0];
  if (!profissional) {
    throw new NotFoundException('Profissional não encontrado');
  }

  // 2. gera os slots do dia (mesma logica que o paciente usa, sem validarAcesso)
  const slots = await this.disponibilidadeService.horariosDoDia(profissional.id, data);

  // 3. se veio "ignorar" (tela de reagendar), libera o slot da consulta que esta sendo movida
  if (ignorar) {
    const r = await this.db.query(
      `SELECT hora_inicio FROM agendamento
       WHERE id = $1 AND id_profissional = $2 AND data = $3`,
      [ignorar, profissional.id, data],
    );
    const horaAtual = r.rows[0]?.hora_inicio;
    if (horaAtual) {
      // marca o slot atual como disponivel (ela vai ser liberada ao reagendar)
      return slots.map((s) =>
        s.hora_inicio === horaAtual ? { ...s, disponivel: true } : s,
      );
    }
  }

  return slots;
}



}