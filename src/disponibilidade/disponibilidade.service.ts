import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { SalvarDisponibilidadeDto } from './dto/salvar-disponibilidade.dto';

@Injectable()
export class DisponibilidadeService {
  constructor(private readonly db: DatabaseService) {}

  async salvar(idUsuario: string, dados: SalvarDisponibilidadeDto): Promise<any> {
    // 1. traduz o usuario logado -> id do profissional
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const profissional = profResult.rows[0];
    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado');
    }

    // 2. validacoes de negocio (relacao entre campos)
    if (dados.horaFim <= dados.horaInicio) {
      throw new BadRequestException('O fim do expediente deve ser depois do início');
    }

        // valida o almoco so se os dois vierem preenchidos
    if (dados.almocoInicio && dados.almocoFim) {              // <-- MUDOU
      if (dados.almocoFim <= dados.almocoInicio) {
        throw new BadRequestException('O fim do almoço deve ser depois do início');
      }
      if (dados.almocoInicio < dados.horaInicio || dados.almocoFim > dados.horaFim) {
        throw new BadRequestException('O almoço deve estar dentro do expediente');
      }
    }

    // 3. para cada dia selecionado, substitui a regra daquele dia (upsert)
    for (const dia of dados.dias) {
      await this.db.query(
        `INSERT INTO disponibilidade
           (id_profissional, dia_semana, hora_inicio, hora_fim,
            duracao_sessao, intervalo, almoco_inicio, almoco_fim, repete_semanalmente)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id_profissional, dia_semana)
         DO UPDATE SET
           hora_inicio = EXCLUDED.hora_inicio,
           hora_fim = EXCLUDED.hora_fim,
           duracao_sessao = EXCLUDED.duracao_sessao,
           intervalo = EXCLUDED.intervalo,
           almoco_inicio = EXCLUDED.almoco_inicio,
           almoco_fim = EXCLUDED.almoco_fim,
           repete_semanalmente = EXCLUDED.repete_semanalmente`,
        [
          profissional.id,
          dia,
          dados.horaInicio,
          dados.horaFim,
          dados.duracaoSessao,
          dados.intervalo,
          dados.almocoInicio ?? null,
          dados.almocoFim ?? null,
          dados.repeteSemanalmente,
        ],
      );
    }

    

    return { mensagem: 'Disponibilidade salva', dias: dados.dias };
  }

    async listar(idUsuario: string): Promise<any[]> {
    // 1. traduz o usuario logado -> id do profissional
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const profissional = profResult.rows[0];
    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado');
    }

    // 2. lista as regras de disponibilidade dele (uma por dia configurado)
    const resultado = await this.db.query(
      `SELECT dia_semana, hora_inicio, hora_fim, duracao_sessao,
              intervalo, almoco_inicio, almoco_fim, repete_semanalmente
       FROM disponibilidade
       WHERE id_profissional = $1`,
      [profissional.id],
    );
    return resultado.rows;
  }

    // "HH:mm" -> minutos totais do dia (ex.: "08:30" -> 510)
  private horaParaMinutos(hora: string): number {
    const [h, m] = hora.split(':').map(Number);
    return h * 60 + m;
  }

  // minutos totais do dia -> "HH:mm" (ex.: 510 -> "08:30")
  private minutosParaHora(minutos: number): string {
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    return `${hh}:${mm}`;
  }

    // gera os blocos de UM dia, a partir da regra de disponibilidade
  private gerarBlocosDoDia(regra: any): any[] {
    const inicioExpediente = this.horaParaMinutos(regra.hora_inicio);
    const fimExpediente = this.horaParaMinutos(regra.hora_fim);
    const passo = regra.duracao_sessao + regra.intervalo;

    // almoco (pode nao existir)
    const temAlmoco = regra.almoco_inicio && regra.almoco_fim;
    const almocoInicio = temAlmoco ? this.horaParaMinutos(regra.almoco_inicio) : null;
    const almocoFim = temAlmoco ? this.horaParaMinutos(regra.almoco_fim) : null;

    const blocos: any[] = [];

    // comeca no inicio do expediente e avanca de "passo" em "passo"
    for (
      let inicio = inicioExpediente;
      inicio + regra.duracao_sessao <= fimExpediente;
      inicio += passo
    ) {
      const fim = inicio + regra.duracao_sessao;

      // o bloco cai dentro do almoco? -> nasce fechado
      const noAlmoco =
        temAlmoco && inicio < almocoFim! && fim > almocoInicio!;

      blocos.push({
        hora_inicio: this.minutosParaHora(inicio),
        hora_fim: this.minutosParaHora(fim),
        estado: noAlmoco ? 'FECHADO' : 'DISPONIVEL',
      });
    }

    return blocos;
  }

    // soma "dias" a uma data "YYYY-MM-DD", retornando outra "YYYY-MM-DD"
  // (sem usar fuso horario, pra evitar o bug de "voltar um dia")
  private somarDias(dataStr: string, dias: number): string {
    const [ano, mes, dia] = dataStr.split('-').map(Number);
    // monta a data em UTC de propósito, e manipula em UTC
    const d = new Date(Date.UTC(ano, mes - 1, dia));
    d.setUTCDate(d.getUTCDate() + dias);
    const a = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    return `${a}-${m}-${dd}`;
  }

    // dia da semana de uma data "YYYY-MM-DD", como SEG/TER/.../DOM
  private diaSemanaDe(dataStr: string): string {
    const [ano, mes, dia] = dataStr.split('-').map(Number);
    const d = new Date(Date.UTC(ano, mes - 1, dia));
    // getUTCDay: 0=domingo, 1=segunda, ... 6=sabado
    const dias = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
    return dias[d.getUTCDay()];
  }


    async gradeSemana(idUsuario: string, inicioSemana: string): Promise<any> {
    // 1. traduz o usuario logado -> id do profissional
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const profissional = profResult.rows[0];
    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado');
    }
    const idProf = profissional.id;

    // 2. gera as 7 datas da semana (seg -> dom)
    const datas: string[] = [];
    for (let i = 0; i < 7; i++) {
      datas.push(this.somarDias(inicioSemana, i));
    }
    const fimSemana = datas[6];

    // 3. busca as regras, os agendamentos e os bloqueios da semana (de uma vez)
    const regrasResult = await this.db.query(
      `SELECT * FROM disponibilidade WHERE id_profissional = $1`,
      [idProf],
    );
    const regras = regrasResult.rows;

    const agendResult = await this.db.query(
      `SELECT a.id, a.data::text, a.hora_inicio, a.status, p.nome AS nome_paciente
       FROM agendamento a
       JOIN paciente p ON p.id = a.id_paciente
       WHERE a.id_profissional = $1
         AND a.data BETWEEN $2 AND $3
         AND a.status IN ('AGENDADO', 'CONFIRMADO', 'REALIZADO')`,
      [idProf, inicioSemana, fimSemana],
    );

    const agendamentos = agendResult.rows;

    const bloqResult = await this.db.query(
      `SELECT data::text, hora_inicio FROM bloqueio_horario
       WHERE id_profissional = $1 AND data BETWEEN $2 AND $3`,
      [idProf, inicioSemana, fimSemana],
    );
    const bloqueios = bloqResult.rows;

    // 4. monta cada dia da semana
    const dias = datas.map((data) => {
      const diaSemana = this.diaSemanaDe(data);
      const regra = regras.find((r) => r.dia_semana === diaSemana);

      // sem regra nesse dia -> dia sem blocos (fechado o dia todo)
      if (!regra) {
        return { data, dia_semana: diaSemana, blocos: [] };
      }

      // gera os blocos base (disponivel / almoco-fechado)
      const blocos = this.gerarBlocosDoDia(regra).map((bloco) => {
        // tem agendamento nesse slot?
        const agend = agendamentos.find(
          (a) => a.data === data && a.hora_inicio === bloco.hora_inicio,
        );
        if (agend) {
          return {
            ...bloco,
            estado: 'AGENDADO',
            id_agendamento: agend.id,
            paciente: agend.nome_paciente,
            status_agendamento: agend.status,
          };
        }

        // tem bloqueio manual nesse slot?
        const bloqueado = bloqueios.find(
          (b) => b.data === data && b.hora_inicio === bloco.hora_inicio,
        );
        if (bloqueado) {
          return { ...bloco, estado: 'FECHADO' };
        }

        // senao, mantem o estado base (DISPONIVEL ou FECHADO por almoco)
        return bloco;
      });

      return { data, dia_semana: diaSemana, blocos };
    });

    return { inicio: inicioSemana, fim: fimSemana, dias };
  }
  
  
  async gradeSemanaClinica(                             
    idProfissional: string,                             
    inicioSemana: string,                                 
    idClinicaVisao: string,                              
  ): Promise<any> {                                      
    // 1. gera as 7 datas da semana (seg -> dom)        
    const datas: string[] = [];                             
    for (let i = 0; i < 7; i++) {                          
      datas.push(this.somarDias(inicioSemana, i));         
    }                                                        
    const fimSemana = datas[6];                               

    // 2. regras de disponibilidade do profissional        
    const regrasResult = await this.db.query(                  
      `SELECT * FROM disponibilidade WHERE id_profissional = $1`, 
      [idProfissional],                                      
    );                                                        
    const regras = regrasResult.rows;                          

    const agendResult = await this.db.query(                  
      `SELECT a.id, a.data::text, a.hora_inicio, a.status, a.id_clinica,
              p.nome AS nome_paciente                          
       FROM agendamento a                                    
       JOIN paciente p ON p.id = a.id_paciente               
       WHERE a.id_profissional = $1                       
         AND a.data BETWEEN $2 AND $3                         
         AND a.status IN ('AGENDADO', 'CONFIRMADO', 'REALIZADO')`,
      [idProfissional, inicioSemana, fimSemana],              
    );                                                       
    const agendamentos = agendResult.rows;                    

    // 4. bloqueios manuais da semana                        
    const bloqResult = await this.db.query(                    
      `SELECT data::text, hora_inicio FROM bloqueio_horario   
       WHERE id_profissional = $1 AND data BETWEEN $2 AND $3`,  
      [idProfissional, inicioSemana, fimSemana],             
    );                                                       
    const bloqueios = bloqResult.rows;                      

    // 5. monta cada dia da semana                          
    const dias = datas.map((data) => {                         
      const diaSemana = this.diaSemanaDe(data);                
      const regra = regras.find((r) => r.dia_semana === diaSemana); 

      // sem regra nesse dia -> dia fechado (sem blocos)      
      if (!regra) {                                            
        return { data, dia_semana: diaSemana, blocos: [] };    
      }                                                      

      const blocos = this.gerarBlocosDoDia(regra).map((bloco) => { 
        // tem agendamento nesse slot?                         
        const agend = agendamentos.find(                       
          (a) => a.data === data && a.hora_inicio === bloco.hora_inicio, 
        );                                                     
        if (agend) {                                           
          // REGRA DE PRIVACIDADE: nome so se a consulta for desta clinica
          const daMinhaClinica = agend.id_clinica === idClinicaVisao; 
          return {                                             
            ...bloco,                                        
            estado: 'AGENDADO',                             
            paciente: daMinhaClinica ? agend.nome_paciente : null, 
            status_agendamento: agend.status,               
          };                                                 
        }                                                  

        // tem bloqueio manual nesse slot?                 
        const bloqueado = bloqueios.find(                   
          (b) => b.data === data && b.hora_inicio === bloco.hora_inicio, 
        );                                           
        if (bloqueado) {                                
          return { ...bloco, estado: 'FECHADO' };      
        }                                               

        // senao, mantem o estado base (DISPONIVEL ou FECHADO por almoco)
        return bloco;                                    
      });                                                    

      return { data, dia_semana: diaSemana, blocos };          
    });                                                       

    return { inicio: inicioSemana, fim: fimSemana, dias };     
  }                                                           

    async editarSlot(
    idUsuario: string,
    dados: { data: string; horaInicio: string; horaFim: string; acao: 'FECHAR' | 'LIBERAR' },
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
    const idProf = profissional.id;

    // 2. valida que o slot EXISTE na regra daquele dia
    const diaSemana = this.diaSemanaDe(dados.data);
    const regraResult = await this.db.query(
      `SELECT * FROM disponibilidade WHERE id_profissional = $1 AND dia_semana = $2`,
      [idProf, diaSemana],
    );
    const regra = regraResult.rows[0];
    if (!regra) {
      throw new BadRequestException('Não há expediente nesse dia');
    }
    const blocos = this.gerarBlocosDoDia(regra);
    const blocoValido = blocos.find((b) => b.hora_inicio === dados.horaInicio);
    if (!blocoValido) {
      throw new BadRequestException('Horário inválido para esse dia');
    }

    // 3. pega uma conexao reservada (pode haver 2 operacoes juntas -> transacao)
    const client = await this.db.getClient();
    try {
      await client.query('BEGIN');

      // 3a. se existe agendamento ATIVO nesse slot, cancela (vale para FECHAR e LIBERAR)
      await client.query(
        `UPDATE agendamento
         SET status = 'CANCELADO'
         WHERE id_profissional = $1 AND data = $2 AND hora_inicio = $3
           AND status IN ('AGENDADO', 'CONFIRMADO', 'REALIZADO')`,
        [idProf, dados.data, dados.horaInicio],
      );

      if (dados.acao === 'FECHAR') {
        // 3b. cria o bloqueio (se ja existir, nao duplica)
        await client.query(
          `INSERT INTO bloqueio_horario (id_profissional, data, hora_inicio, hora_fim)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (id_profissional, data, hora_inicio) DO NOTHING`,
          [idProf, dados.data, dados.horaInicio, dados.horaFim],
        );
      } else {
        // 3c. LIBERAR: remove o bloqueio (se houver)
        await client.query(
          `DELETE FROM bloqueio_horario
           WHERE id_profissional = $1 AND data = $2 AND hora_inicio = $3`,
          [idProf, dados.data, dados.horaInicio],
        );
      }

      await client.query('COMMIT');
    } catch (erro) {
      await client.query('ROLLBACK');
      throw erro;
    } finally {
      client.release();
    }

    return {
      data: dados.data,
      hora_inicio: dados.horaInicio,
      estado: dados.acao === 'FECHAR' ? 'FECHADO' : 'DISPONIVEL',
    };
  }

    // gera os blocos de UM dia de UM profissional, com o estado de cada um.
  // Usado tanto internamente quanto por outros modulos (ex.: agendamento).
  async horariosDoDia(idProfissional: string, data: string): Promise<any[]> {
    // 1. pega a regra daquele dia da semana
    const diaSemana = this.diaSemanaDe(data);
    const regraResult = await this.db.query(
      `SELECT * FROM disponibilidade WHERE id_profissional = $1 AND dia_semana = $2`,
      [idProfissional, diaSemana],
    );
    const regra = regraResult.rows[0];
    if (!regra) {
      return []; // sem expediente nesse dia -> sem horarios
    }

    // 2. busca os agendamentos ativos e os bloqueios DAQUELE dia
    const agendResult = await this.db.query(
      `SELECT hora_inicio FROM agendamento
       WHERE id_profissional = $1 AND data = $2
         AND status IN ('AGENDADO', 'CONFIRMADO', 'REALIZADO')`,
      [idProfissional, data],
    );
    const horasAgendadas = agendResult.rows.map((a) => a.hora_inicio);

    const bloqResult = await this.db.query(
      `SELECT hora_inicio FROM bloqueio_horario
       WHERE id_profissional = $1 AND data = $2`,
      [idProfissional, data],
    );
    const horasBloqueadas = bloqResult.rows.map((b) => b.hora_inicio);

    // 3. gera os blocos e marca cada um como disponivel ou nao
    const blocos = this.gerarBlocosDoDia(regra).map((bloco) => {
      const ocupado =
        bloco.estado === 'FECHADO' ||                      
        horasAgendadas.includes(bloco.hora_inicio) ||       
        horasBloqueadas.includes(bloco.hora_inicio);       

      return {
        hora_inicio: bloco.hora_inicio,
        hora_fim: bloco.hora_fim,
        disponivel: !ocupado,
      };
    });

    return blocos;
  }


  
}