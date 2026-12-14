import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { PdfService } from '../pdf/pdf.service'; // <-- NOVO

@Injectable()
export class RelatorioClinicaService {
  constructor(private readonly db: DatabaseService,
    private readonly pdfService: PdfService,
  ) {}

  async financeiro(idUsuario: string, mes?: string, idProfissional?: string): Promise<any> {
    // 1. traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }

    const refMes = mes ? `${mes}-01` : null;
    const valores: any[] = [admin.id_clinica, refMes];
    let filtroProf = '';
    if (idProfissional) {
      valores.push(idProfissional);
      filtroProf = `AND ag.id_profissional = $3`;
    }

    // 2. agrupa os pagamentos desta clinica POR PROFISSIONAL
    const resultado = await this.db.query(
      `SELECT
         pr.id AS id_profissional,
         pr.nome AS profissional,
         COALESCE(pc.comissao_percentual, 0) AS comissao_percentual,
         COALESCE(SUM(pg.valor) FILTER (WHERE pg.status IN ('PAGO', 'PENDENTE')), 0) AS faturado,
         COALESCE(SUM(pg.valor) FILTER (WHERE pg.status = 'PAGO'), 0) AS recebido,
         COALESCE(SUM(pg.valor) FILTER (WHERE pg.status = 'PENDENTE'), 0) AS pendente
       FROM pagamento pg
       JOIN agendamento ag ON ag.id = pg.id_agendamento
       JOIN profissional pr ON pr.id = ag.id_profissional
       LEFT JOIN profissional_clinica pc
         ON pc.id_profissional = pr.id AND pc.id_clinica = $1
       WHERE ag.id_clinica = $1
         AND date_trunc('month', ag.data) = date_trunc('month', COALESCE($2::date, CURRENT_DATE))
         ${filtroProf}
       GROUP BY pr.id, pr.nome, pc.comissao_percentual
       ORDER BY pr.nome`,
      valores,
    );

    const arred = (n: number) => Math.round(n * 100) / 100;

    const profissionais = resultado.rows.map((r) => {
      const faturado = Number(r.faturado);
      const recebido = Number(r.recebido);
      const pendente = Number(r.pendente);
      const perc = Number(r.comissao_percentual);
      const comissao = arred((faturado * perc) / 100); // "Comissao Clinica" / "Parte Clinica"
      const liquido = arred(faturado - comissao);       // o que vai pro profissional
      return {
        profissional: r.profissional,
        faturado: arred(faturado),
        comissao_percentual: perc,
        comissao,
        liquido,
        recebido: arred(recebido),
        pendente: arred(pendente),
      };
    });

    const totais = {
      faturamento: arred(profissionais.reduce((s, p) => s + p.faturado, 0)),
      recebido: arred(profissionais.reduce((s, p) => s + p.recebido, 0)),
      pendente: arred(profissionais.reduce((s, p) => s + p.pendente, 0)),
      parte_clinica: arred(profissionais.reduce((s, p) => s + p.comissao, 0)), // KPI novo
      liquido: arred(profissionais.reduce((s, p) => s + p.liquido, 0)),
    };

    return { totais, profissionais };
  }

  async atendimento(idUsuario: string, mes?: string, idProfissional?: string): Promise<any> {
    // 1. traduz o usuario logado -> id da clinica
    const adminResult = await this.db.query(
      `SELECT id_clinica FROM administrador WHERE id_usuario = $1`,
      [idUsuario],
    );
    const admin = adminResult.rows[0];
    if (!admin) {
      throw new NotFoundException('Clínica não encontrada');
    }

    const refMes = mes ? `${mes}-01` : null;
    const valores: any[] = [admin.id_clinica, refMes];
    let filtroProf = '';
    if (idProfissional) {
      valores.push(idProfissional);
      filtroProf = `AND ag.id_profissional = $3`;
    }

    // 2. conta as consultas desta clinica POR PROFISSIONAL e por status
    const resultado = await this.db.query(
      `SELECT
         pr.id AS id_profissional,
         pr.nome AS profissional,
         COUNT(*) FILTER (WHERE ag.status <> 'REAGENDADO')::int AS agendados,
         COUNT(*) FILTER (WHERE ag.status = 'REALIZADO')::int   AS realizados,
         COUNT(*) FILTER (WHERE ag.status = 'CANCELADO')::int   AS cancelados,
         COUNT(*) FILTER (WHERE ag.status = 'FALTA')::int       AS faltas
       FROM agendamento ag
       JOIN profissional pr ON pr.id = ag.id_profissional
       WHERE ag.id_clinica = $1
         AND date_trunc('month', ag.data) = date_trunc('month', COALESCE($2::date, CURRENT_DATE))
         ${filtroProf}
       GROUP BY pr.id, pr.nome
       ORDER BY pr.nome`,
      valores,
    );

    const profissionais = resultado.rows;
    const soma = (campo: string) => profissionais.reduce((s, o) => s + o[campo], 0);

    const realizados = soma('realizados');
    const faltas = soma('faltas');
    const base = realizados + faltas;
    const taxaComparecimento = base === 0 ? 0 : Math.round((realizados / base) * 1000) / 10;

    const totais = {
      agendados: soma('agendados'),
      realizados,
      cancelados: soma('cancelados'),
      faltas,
      taxa_comparecimento: taxaComparecimento,
    };

    return { totais, profissionais };
  }

    async financeiroPdf(idUsuario: string, mes?: string, idProfissional?: string): Promise<Buffer> {   // <-- NOVO
    const dados = await this.financeiro(idUsuario, mes, idProfissional);
    const nome = await this.nomeClinica(idUsuario);
    return this.pdfService.gerar(this.docFinanceiro(dados, nome, mes));
  }

  async atendimentoPdf(idUsuario: string, mes?: string, idProfissional?: string): Promise<Buffer> {   // <-- NOVO
    const dados = await this.atendimento(idUsuario, mes, idProfissional);
    const nome = await this.nomeClinica(idUsuario);
    return this.pdfService.gerar(this.docAtendimento(dados, nome, mes));
  }

  // nome da clinica do admin logado (pro subtitulo do PDF)
  private async nomeClinica(idUsuario: string): Promise<string> {   // <-- NOVO
    const r = await this.db.query(
      `SELECT c.nome FROM administrador a JOIN clinica c ON c.id = a.id_clinica WHERE a.id_usuario = $1`,
      [idUsuario],
    );
    return r.rows[0]?.nome ?? '';
  }

  private brl(n: number): string {   // <-- NOVO
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
  }

  private mesExtenso(mes?: string): string {   // <-- NOVO
    if (!mes) {
      const d = new Date();
      mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
    const [ano, m] = mes.split('-');
    const nomes = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
                   'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    return `${nomes[Number(m) - 1]}/${ano}`;
  }

  private docFinanceiro(dados: any, nomeClinica: string, mes?: string): any {   // <-- NOVO
    const { totais, profissionais } = dados;

    const corpo = [
      [
        { text: 'Profissional', bold: true, fillColor: '#f0f2f5' },
        { text: 'Faturado', bold: true, fillColor: '#f0f2f5', alignment: 'right' },
        { text: 'Comissão Clínica', bold: true, fillColor: '#f0f2f5', alignment: 'right' },
        { text: 'Líquido', bold: true, fillColor: '#f0f2f5', alignment: 'right' },
      ],
      ...profissionais.map((o: any) => [
        o.profissional,
        { text: this.brl(o.faturado), alignment: 'right' },
        { text: `${this.brl(o.comissao)} (${o.comissao_percentual}%)`, alignment: 'right' },
        { text: this.brl(o.liquido), alignment: 'right' },
      ]),
      [
        { text: 'Total', bold: true },
        { text: this.brl(totais.faturamento), bold: true, alignment: 'right' },
        { text: this.brl(totais.parte_clinica), bold: true, alignment: 'right' },
        { text: this.brl(totais.liquido), bold: true, alignment: 'right' },
      ],
    ];

    const kpi = (rotulo: string, valor: string) => ({
      text: [{ text: `${rotulo}\n`, color: '#666', fontSize: 9 }, { text: valor, bold: true, fontSize: 12 }],
    });

    return {
      pageMargins: [40, 50, 40, 40],
      defaultStyle: { font: 'Roboto', fontSize: 10 },
      content: [
        { text: 'Relatório Financeiro', fontSize: 18, bold: true },
        { text: `${nomeClinica} · ${this.mesExtenso(mes)}`, color: '#666', margin: [0, 2, 0, 14] },
        {
          columns: [
            kpi('Faturamento', this.brl(totais.faturamento)),
            kpi('Recebido', this.brl(totais.recebido)),
            kpi('Pendente', this.brl(totais.pendente)),
            kpi('Parte Clínica', this.brl(totais.parte_clinica)),
            kpi('Líquido', this.brl(totais.liquido)),
          ],
          columnGap: 8,
          margin: [0, 0, 0, 16],
        },
        {
          table: { headerRows: 1, widths: ['*', 'auto', 'auto', 'auto'], body: corpo },
          layout: 'lightHorizontalLines',
        },
      ],
    };
  }

  private docAtendimento(dados: any, nomeClinica: string, mes?: string): any {   // <-- NOVO
    const { totais, profissionais } = dados;

    const cab = (t: string, a: string = 'right') =>
      ({ text: t, bold: true, fillColor: '#f0f2f5', alignment: a });

    const corpo = [
      [cab('Profissional', 'left'), cab('Agendados'), cab('Realizados'), cab('Cancelados'), cab('Faltas')],
      ...profissionais.map((o: any) => [
        o.profissional,
        { text: String(o.agendados), alignment: 'right' },
        { text: String(o.realizados), alignment: 'right' },
        { text: String(o.cancelados), alignment: 'right' },
        { text: String(o.faltas), alignment: 'right' },
      ]),
      [
        { text: 'Total', bold: true },
        { text: String(totais.agendados), bold: true, alignment: 'right' },
        { text: String(totais.realizados), bold: true, alignment: 'right' },
        { text: String(totais.cancelados), bold: true, alignment: 'right' },
        { text: String(totais.faltas), bold: true, alignment: 'right' },
      ],
    ];

    const kpi = (rotulo: string, valor: string) => ({
      text: [{ text: `${rotulo}\n`, color: '#666', fontSize: 9 }, { text: valor, bold: true, fontSize: 13 }],
    });

    return {
      pageMargins: [40, 50, 40, 40],
      defaultStyle: { font: 'Roboto', fontSize: 10 },
      content: [
        { text: 'Relatório de Atendimento', fontSize: 18, bold: true },
        { text: `${nomeClinica} · ${this.mesExtenso(mes)}`, color: '#666', margin: [0, 2, 0, 14] },
        {
          columns: [
            kpi('Realizados', String(totais.realizados)),
            kpi('Cancelados', String(totais.cancelados)),
            kpi('Faltas', String(totais.faltas)),
            kpi('Taxa de comparecimento', `${totais.taxa_comparecimento}%`),
          ],
          columnGap: 10,
          margin: [0, 0, 0, 16],
        },
        {
          table: { headerRows: 1, widths: ['*', 'auto', 'auto', 'auto', 'auto'], body: corpo },
          layout: 'lightHorizontalLines',
        },
      ],
    };
  }

}