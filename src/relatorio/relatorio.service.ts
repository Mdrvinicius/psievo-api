import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { PdfService } from '../pdf/pdf.service'; // <-- NOVO

@Injectable()
export class RelatorioService {
  constructor(private readonly db: DatabaseService,
    private readonly pdfService: PdfService,
  )
   {}

  async financeiro(idUsuario: string, mes?: string): Promise<any> {
    // 1. traduz o usuario logado -> id do profissional
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const prof = profResult.rows[0];
    if (!prof) {
      throw new NotFoundException('Profissional não encontrado');
    }

    // mes de referencia: "YYYY-MM" -> primeiro dia; sem mes = mes atual
    const refMes = mes ? `${mes}-01` : null;

    // 2. agrupa os pagamentos por origem (cada clinica + autonomo)
    const resultado = await this.db.query(
      `SELECT
         ag.id_clinica,
         COALESCE(c.nome, 'Autônomo') AS origem,
         COALESCE(pc.comissao_percentual, 0) AS comissao_percentual,
         COALESCE(SUM(pg.valor) FILTER (WHERE pg.status IN ('PAGO', 'PENDENTE')), 0) AS faturado,
         COALESCE(SUM(pg.valor) FILTER (WHERE pg.status = 'PAGO'), 0) AS recebido,
         COALESCE(SUM(pg.valor) FILTER (WHERE pg.status = 'PENDENTE'), 0) AS pendente
       FROM pagamento pg
       JOIN agendamento ag ON ag.id = pg.id_agendamento
       LEFT JOIN clinica c ON c.id = ag.id_clinica
       LEFT JOIN profissional_clinica pc
         ON pc.id_clinica = ag.id_clinica AND pc.id_profissional = ag.id_profissional
       WHERE ag.id_profissional = $1
         AND date_trunc('month', ag.data) = date_trunc('month', COALESCE($2::date, CURRENT_DATE))
       GROUP BY ag.id_clinica, c.nome, pc.comissao_percentual
       ORDER BY origem`,
      [prof.id, refMes],
    );

    // 3. no JS: comissao e liquido por origem + os totais (KPIs)
    const arred = (n: number) => Math.round(n * 100) / 100; // 2 casas

    const origens = resultado.rows.map((r) => {
      const faturado = Number(r.faturado);
      const recebido = Number(r.recebido);
      const pendente = Number(r.pendente);
      const perc = Number(r.comissao_percentual);
      const comissao = arred((faturado * perc) / 100);
      const liquido = arred(faturado - comissao);
      return {
        origem: r.origem,
        faturado: arred(faturado),
        comissao_percentual: perc,
        comissao,
        liquido,
        recebido: arred(recebido),
        pendente: arred(pendente),
      };
    });

    const totais = {
      faturamento: arred(origens.reduce((s, o) => s + o.faturado, 0)),
      recebido: arred(origens.reduce((s, o) => s + o.recebido, 0)),
      pendente: arred(origens.reduce((s, o) => s + o.pendente, 0)),
      liquido: arred(origens.reduce((s, o) => s + o.liquido, 0)),
    };

    return { totais, origens };
  }

    async atendimento(idUsuario: string, mes?: string): Promise<any> {
    // 1. traduz o usuario logado -> id do profissional
    const profResult = await this.db.query(
      `SELECT id FROM profissional WHERE id_usuario = $1`,
      [idUsuario],
    );
    const prof = profResult.rows[0];
    if (!prof) {
      throw new NotFoundException('Profissional não encontrado');
    }

    const refMes = mes ? `${mes}-01` : null;

    // 2. conta as consultas por origem e por status
    const resultado = await this.db.query(
      `SELECT
         ag.id_clinica,
         COALESCE(c.nome, 'Autônomo') AS origem,
         COUNT(*) FILTER (WHERE ag.status <> 'REAGENDADO')::int AS agendados,
         COUNT(*) FILTER (WHERE ag.status = 'REALIZADO')::int   AS realizados,
         COUNT(*) FILTER (WHERE ag.status = 'CANCELADO')::int   AS cancelados,
         COUNT(*) FILTER (WHERE ag.status = 'FALTA')::int       AS faltas
       FROM agendamento ag
       LEFT JOIN clinica c ON c.id = ag.id_clinica
       WHERE ag.id_profissional = $1
         AND date_trunc('month', ag.data) = date_trunc('month', COALESCE($2::date, CURRENT_DATE))
       GROUP BY ag.id_clinica, c.nome
       ORDER BY origem`,
      [prof.id, refMes],
    );

    const origens = resultado.rows;

    // 3. totais (KPIs) somando as linhas
    const soma = (campo: string) =>
      origens.reduce((s, o) => s + o[campo], 0);

    const realizados = soma('realizados');
    const faltas = soma('faltas');

    // taxa de comparecimento = realizados / (realizados + faltas)
    const base = realizados + faltas;
    const taxaComparecimento = base === 0 ? 0 : Math.round((realizados / base) * 1000) / 10;

    const totais = {
      agendados: soma('agendados'),
      realizados,
      cancelados: soma('cancelados'),
      faltas,
      taxa_comparecimento: taxaComparecimento,
    };

    return { totais, origens };
  }

    async financeiroPdf(idUsuario: string, mes?: string): Promise<Buffer> {   // <-- NOVO
    const dados = await this.financeiro(idUsuario, mes); // reusa o calculo que ja existe
    const doc = this.docFinanceiro(dados, mes);
    return this.pdfService.gerar(doc);
  }

  // formata numero -> "R$ 1.234,56"
  private brl(n: number): string {   // <-- NOVO
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
  }

  // "2026-11" (ou mes atual) -> "Novembro/2026"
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

  // monta a definicao do documento (layout) a partir dos dados do financeiro
  private docFinanceiro(dados: any, mes?: string): any {   // <-- NOVO
    const { totais, origens } = dados;

    const corpo = [
      [
        { text: 'Origem', bold: true, fillColor: '#f0f2f5' },
        { text: 'Faturado', bold: true, fillColor: '#f0f2f5', alignment: 'right' },
        { text: 'Comissão', bold: true, fillColor: '#f0f2f5', alignment: 'right' },
        { text: 'Líquido', bold: true, fillColor: '#f0f2f5', alignment: 'right' },
      ],
      ...origens.map((o: any) => [
        o.origem,
        { text: this.brl(o.faturado), alignment: 'right' },
        { text: `${this.brl(o.comissao)} (${o.comissao_percentual}%)`, alignment: 'right' },
        { text: this.brl(o.liquido), alignment: 'right' },
      ]),
      [
        { text: 'Total', bold: true },
        { text: this.brl(totais.faturamento), bold: true, alignment: 'right' },
        { text: this.brl(totais.faturamento - totais.liquido), bold: true, alignment: 'right' },
        { text: this.brl(totais.liquido), bold: true, alignment: 'right' },
      ],
    ];

    const kpi = (rotulo: string, valor: number) => ({
      text: [
        { text: `${rotulo}\n`, color: '#666', fontSize: 9 },
        { text: this.brl(valor), bold: true, fontSize: 13 },
      ],
    });

    return {
      pageMargins: [40, 50, 40, 40],
      defaultStyle: { font: 'Roboto', fontSize: 10 },
      content: [
        { text: 'Relatório Financeiro', fontSize: 18, bold: true },
        { text: this.mesExtenso(mes), color: '#666', margin: [0, 2, 0, 14] },
        {
          columns: [
            kpi('Faturamento', totais.faturamento),
            kpi('Recebido', totais.recebido),
            kpi('Pendente', totais.pendente),
            kpi('Líquido', totais.liquido),
          ],
          columnGap: 10,
          margin: [0, 0, 0, 16],
        },
        {
          table: { headerRows: 1, widths: ['*', 'auto', 'auto', 'auto'], body: corpo },
          layout: 'lightHorizontalLines',
        },
      ],
    };
  }

    async atendimentoPdf(idUsuario: string, mes?: string): Promise<Buffer> {   // <-- NOVO
    const dados = await this.atendimento(idUsuario, mes); // reusa o calculo que ja existe
    const doc = this.docAtendimento(dados, mes);
    return this.pdfService.gerar(doc);
  }

  private docAtendimento(dados: any, mes?: string): any {   // <-- NOVO
    const { totais, origens } = dados;

    const cab = (t: string, a: string = 'right') =>
      ({ text: t, bold: true, fillColor: '#f0f2f5', alignment: a });

    const corpo = [
      [cab('Origem', 'left'), cab('Agendados'), cab('Realizados'), cab('Cancelados'), cab('Faltas')],
      ...origens.map((o: any) => [
        o.origem,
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
      text: [
        { text: `${rotulo}\n`, color: '#666', fontSize: 9 },
        { text: valor, bold: true, fontSize: 13 },
      ],
    });

    return {
      pageMargins: [40, 50, 40, 40],
      defaultStyle: { font: 'Roboto', fontSize: 10 },
      content: [
        { text: 'Relatório de Atendimento', fontSize: 18, bold: true },
        { text: this.mesExtenso(mes), color: '#666', margin: [0, 2, 0, 14] },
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