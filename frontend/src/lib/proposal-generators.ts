import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle } from 'docx';
import PptxGenJS from 'pptxgenjs';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import mammoth from 'mammoth';
import html2canvas from 'html2canvas';
import { calculateRPA } from './rpa-calculator';
import { calculateAI } from './ai-calculator';
import { apiGetWordTemplate, apiGetPPTXTemplate, apiAIChat } from './api';

export interface ProposalData {
  clientName: string;
  titulo: string;
  responsavel: string;
  validadeDias: number;
  introducao: string;
  estimates: EstimateItem[];
  dataGeracao: string;
  premises: string[];
}

export interface EstimateItem {
  id: string;
  nome: string;
  type: 'rpa' | 'ai';
  area: string;
  frequencia: string;
  row: any; // raw DB row
  results: {
    viabilidade: string;
    propostaHoras: number | string;
    beneficiosAnuais: number;
    paybackEstimado: number;
    custoPropostaTotal: number;
  };
}

const MESES_EXTENSO = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

function numPtBR(n: number): string {
  const units = ['','um','dois','três','quatro','cinco','seis','sete','oito','nove',
    'dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
  const tens = ['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
  const hundreds = ['','cem','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
  if (n === 0) return 'zero';
  if (n < 20) return units[n];
  if (n < 100) { const u = n % 10; return u === 0 ? tens[Math.floor(n/10)] : `${tens[Math.floor(n/10)]} e ${units[u]}`; }
  if (n < 1000) { const h = Math.floor(n/100); const r = n % 100; return r === 0 ? hundreds[h] : `${h === 1 ? 'cento' : hundreds[h]} e ${numPtBR(r)}`; }
  const th = Math.floor(n/1000); const r = n % 1000;
  const thStr = th === 1 ? 'mil' : `${numPtBR(th)} mil`;
  return r === 0 ? thStr : `${thStr} e ${numPtBR(r)}`;
}

function fmtBRL(v: number) {
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtHoras(v: number | string) {
  return typeof v === 'number' ? `${v.toFixed(0)}h` : v;
}

export function buildEstimateItems(rows: any[]): EstimateItem[] {
  return rows.map(row => {
    const isAI = row.type === 'ai';
    const inputs = {
      clienteId: row.client_id != null ? String(row.client_id) : null,
      cliente: row.cliente ?? '',
      area: row.area ?? '',
      responsavel: row.responsavel ?? '',
      nomeAutomacao: row.nome ?? '',
      nomeAgente: row.nome ?? '',
      sistemasUtilizados: row.sistemas_utilizados ?? '',
      passoAPasso: row.passo_a_passo ?? '',
      linkEspecificacao: row.link_especificacao ?? '',
      entradaDados: row.entrada_dados ?? '',
      frequencia: row.frequencia ?? '',
      volumeTransacoes: Number(row.volume_transacoes ?? 0),
      tempoMedioTransacao: Number(row.tempo_medio_transacao ?? 0),
      qtdColaboradores: Number(row.qtd_colaboradores ?? 0),
      custoTotalMensal: Number(row.custo_total_mensal ?? 0),
      cargaHorariaDiaria: Number(row.carga_horaria_diaria ?? 0),
      mediaDiasMes: Number(row.media_dias_mes ?? 0),
      mediaErrosHumanos: Number(row.media_erros_humanos ?? 0),
      qtdEtapas: row.qtd_etapas ?? '',
      dificuldadeDecisoes: row.dificuldade_decisoes ?? '',
      mediaCasosIncompletos: Number(row.media_casos_incompletos ?? 0),
      qtdAplicacoes: row.qtd_aplicacoes ?? '',
      percentualDigital: Number(row.percentual_digital ?? 0),
      dadosEscaneados: row.dados_escaneados ?? '',
      documentacao: Number(row.documentacao ?? 0),
      homologacao: Number(row.homologacao ?? 0),
      operacaoAssistida: Number(row.operacao_assistida ?? 0),
      acrescimoHoras: Number(row.acrescimo_horas ?? 0),
      margemPercentual: Number(row.margem_percentual ?? 15),
      percentualSustentacao: Number(row.percentual_sustentacao ?? 5),
      custoMedioRPA: Number(row.custo_medio_rpa ?? 200),
      custoImplantacao: Number(row.custo_implantacao ?? 0),
      comentarios: row.comentarios ?? '',
      decisaoRegras: row.decisao_regras ?? '',
      mudancaProcesso: row.mudanca_processo ?? '',
      mudancaSistema: row.mudanca_sistema ?? '',
      captcha: row.captcha ?? '',
      picosProcesso: row.picos_processo ?? '',
      citrixVDI: row.citrix_vdi ?? '',
      tiposAcoes: row.tipos_acoes ?? [],
      percentualEstruturado: row.percentual_estruturado ?? '',
      padraoERP: row.padrao_erp ?? '',
      nivelRaciocinio: row.nivel_raciocinio ?? '',
      estabilidadeProcesso: row.estabilidade_processo ?? '',
      estabilidadeSistemas: row.estabilidade_sistemas ?? '',
      autenticacaoAvancada: row.autenticacao_avancada ?? '',
      aprendizadoContinuo: row.aprendizado_continuo ?? '',
      apisIntegrados: row.apis_integrados ?? '',
      percentualNaoEstruturado: row.percentual_nao_estruturado ?? '',
    } as any;

    const res = isAI ? calculateAI(inputs) : calculateRPA(inputs);
    return {
      id: row.id,
      nome: row.nome ?? '',
      type: row.type,
      area: row.area ?? '',
      frequencia: row.frequencia ?? '',
      row,
      results: {
        viabilidade: res.viabilidade,
        propostaHoras: res.propostaHoras,
        beneficiosAnuais: res.beneficiosAnuais,
        paybackEstimado: res.paybackEstimado,
        custoPropostaTotal: res.custoPropostaTotal ?? 0,
      },
    };
  });
}

// ── PDF from template ─────────────────────────────────────────────────────────

async function generatePDFFromTemplate(data: ProposalData, template: { name: string; base64: string }) {
  // 1. Fill the Word template
  const binaryStr = atob(template.base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

  const zip = new PizZip(bytes);
  const docx = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: '{{', end: '}}' },
  });
  docx.render(await buildTemplateData(data));

  const filledBuffer = docx.getZip().generate({ type: 'arraybuffer' });

  // 2. Convert filled .docx → HTML via mammoth
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: filledBuffer });

  // 3. Render HTML in a hidden off-screen div
  const container = document.createElement('div');
  container.style.cssText = [
    'position:fixed', 'left:-9999px', 'top:0',
    'width:794px',   // A4 at 96dpi ≈ 794px
    'background:#fff',
    'font-family:Arial,sans-serif',
    'font-size:12px',
    'line-height:1.5',
    'padding:40px',
    'box-sizing:border-box',
    'color:#000',
  ].join(';');
  container.innerHTML = html;
  document.body.appendChild(container);

  try {
    // 4. Capture with html2canvas
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      width: 794,
    });

    // 5. Build PDF — slice canvas into A4 pages
    const A4_W_MM = 210;
    const A4_H_MM = 297;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pxPerMm = canvas.width / A4_W_MM;
    const pageHeightPx = A4_H_MM * pxPerMm;
    const totalPages = Math.ceil(canvas.height / pageHeightPx);

    for (let i = 0; i < totalPages; i++) {
      if (i > 0) pdf.addPage();
      const srcY = i * pageHeightPx;
      const sliceH = Math.min(pageHeightPx, canvas.height - srcY);

      // Create a slice canvas for this page
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceH;
      const ctx = pageCanvas.getContext('2d')!;
      ctx.drawImage(canvas, 0, srcY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

      const imgData = pageCanvas.toDataURL('image/jpeg', 0.95);
      const sliceHMm = (sliceH / canvas.width) * A4_W_MM;
      pdf.addImage(imgData, 'JPEG', 0, 0, A4_W_MM, sliceHMm);
    }

    pdf.save(`proposta_${data.clientName.replace(/\s+/g, '_')}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}

// ── PDF ───────────────────────────────────────────────────────────────────────

export async function generatePDF(data: ProposalData) {
  // Use template if available
  const template = await apiGetWordTemplate().catch(() => null);
  if (template) {
    await generatePDFFromTemplate(data, template);
    return;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const PRIMARY = [79, 70, 229] as [number, number, number]; // indigo-600
  const GRAY = [100, 116, 139] as [number, number, number];

  // ── CAPA ──
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, W, 80, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text(data.titulo, W / 2, 38, { align: 'center' });

  doc.setFontSize(13);
  doc.setFont('helvetica', 'normal');
  doc.text(data.clientName, W / 2, 50, { align: 'center' });

  doc.setFontSize(9);
  doc.text(`Gerado em: ${data.dataGeracao}  |  Validade: ${data.validadeDias} dias`, W / 2, 62, { align: 'center' });
  doc.text(`Responsável: ${data.responsavel}`, W / 2, 70, { align: 'center' });

  let y = 95;

  // ── INTRODUÇÃO ──
  if (data.introducao.trim()) {
    doc.setTextColor(...PRIMARY);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Introdução', 14, y);
    y += 6;

    doc.setTextColor(30, 30, 30);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(data.introducao, W - 28);
    doc.text(lines, 14, y);
    y += lines.length * 5 + 10;
  }

  // ── SUMÁRIO EXECUTIVO ──
  if (data.estimates.length > 0) {
    doc.setTextColor(...PRIMARY);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Sumário de Automações', 14, y);
    y += 4;

    const totalHoras = data.estimates.reduce((s, e) => s + (typeof e.results.propostaHoras === 'number' ? e.results.propostaHoras : 0), 0);
    const totalROI = data.estimates.reduce((s, e) => s + e.results.beneficiosAnuais, 0);
    const totalCusto = data.estimates.reduce((s, e) => s + e.results.custoPropostaTotal, 0);

    autoTable(doc, {
      startY: y,
      head: [['Processo', 'Tipo', 'Área', 'Horas', 'Viabilidade', 'ROI Anual', 'Investimento']],
      body: data.estimates.map(e => [
        e.nome,
        e.type.toUpperCase(),
        e.area || '—',
        fmtHoras(e.results.propostaHoras),
        e.results.viabilidade,
        fmtBRL(e.results.beneficiosAnuais),
        fmtBRL(e.results.custoPropostaTotal),
      ]),
      foot: [['', '', 'TOTAL', `${totalHoras.toFixed(0)}h`, '', fmtBRL(totalROI), fmtBRL(totalCusto)]],
      headStyles: { fillColor: PRIMARY, fontSize: 8, fontStyle: 'bold' },
      footStyles: { fillColor: [240, 240, 255], fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      alternateRowStyles: { fillColor: [248, 249, 252] },
      margin: { left: 14, right: 14 },
    });

    y = (doc as any).lastAutoTable.finalY + 12;
  }

  // ── DETALHE POR PROCESSO ──
  for (const est of data.estimates) {
    if (y > 230) { doc.addPage(); y = 20; }

    doc.setFillColor(245, 247, 255);
    doc.roundedRect(14, y, W - 28, 8, 2, 2, 'F');
    doc.setTextColor(...PRIMARY);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(`${est.nome}  (${est.type.toUpperCase()})`, 18, y + 5.5);
    y += 12;

    const rows: [string, string][] = [
      ['Área', est.area || '—'],
      ['Frequência', est.frequencia || '—'],
      ['Viabilidade', est.results.viabilidade],
      ['Horas estimadas', fmtHoras(est.results.propostaHoras)],
      ['ROI Anual', fmtBRL(est.results.beneficiosAnuais)],
      ['Payback', `${est.results.paybackEstimado.toFixed(1)} meses`],
      ['Investimento estimado', fmtBRL(est.results.custoPropostaTotal)],
    ];

    autoTable(doc, {
      startY: y,
      body: rows,
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55, textColor: GRAY }, 1: { cellWidth: 'auto' } },
      bodyStyles: { fontSize: 8 },
      margin: { left: 14, right: 14 },
      theme: 'plain',
    });

    y = (doc as any).lastAutoTable.finalY + 10;
  }

  // ── RODAPÉ EM TODAS AS PÁGINAS ──
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.text(`Página ${i} de ${pageCount}  |  ${data.titulo}  |  Válido por ${data.validadeDias} dias`, W / 2, 290, { align: 'center' });
  }

  doc.save(`proposta_${data.clientName.replace(/\s+/g, '_')}.pdf`);
}

// ── WORD ──────────────────────────────────────────────────────────────────────

async function formatPassoAPassoWithAI(text: string): Promise<string> {
  if (!text || text === '—') return text;
  try {
    const res = await apiAIChat({
      messages: [
        {
          role: 'system',
          content:
            'Você formata descrições de processos empresariais. Receba o texto e retorne uma lista de passos numerados, um por linha, no formato "1. Passo\\n2. Passo\\n3. Passo". Retorne SOMENTE a lista, sem introdução ou comentários extras.',
        },
        { role: 'user', content: text },
      ],
      temperature: 0,
      max_tokens: 1024,
    });
    return res.choices[0]?.message?.content?.trim() ?? text;
  } catch {
    return text;
  }
}

async function buildTemplateData(data: ProposalData) {
  const totalHoras = data.estimates.reduce(
    (s, e) => s + (typeof e.results.propostaHoras === 'number' ? e.results.propostaHoras : 0), 0
  );
  const totalROI = data.estimates.reduce((s, e) => s + e.results.beneficiosAnuais, 0);
  const totalCusto = data.estimates.reduce((s, e) => s + e.results.custoPropostaTotal, 0);

  const premissasFormatadas = data.premises.map(p => `• ${p}`).join('\n');

  const formattedPassos = await Promise.all(
    data.estimates.map(e => formatPassoAPassoWithAI(e.row?.passo_a_passo || '—'))
  );

  const [dia, mes, ano] = data.dataGeracao.split('/');
  const diaNum = parseInt(dia ?? '0', 10);
  const mesNum = parseInt(mes ?? '0', 10);
  const anoNum = parseInt(ano ?? '0', 10);

  return {
    titulo: data.titulo,
    clientName: data.clientName,
    responsavel: data.responsavel,
    dataGeracao: data.dataGeracao,
    dia: dia ?? '',
    mes: mes ?? '',
    ano: ano ?? '',
    diaExtenso: numPtBR(diaNum),
    mesExtenso: MESES_EXTENSO[mesNum - 1] ?? '',
    anoExtenso: numPtBR(anoNum),
    validadeDias: String(data.validadeDias),
    introducao: data.introducao,
    totalProcessos: String(data.estimates.length),
    totalHoras: `${totalHoras.toFixed(0)}h`,
    totalROI: fmtBRL(totalROI),
    totalInvestimento: fmtBRL(totalCusto),
    premissasFormatadas,
    premises: data.premises.map(texto => ({ texto })),
    estimates: data.estimates.map((e, i) => ({
      nome: e.nome,
      tipo: e.type.toUpperCase(),
      area: e.area || '—',
      frequencia: e.frequencia || '—',
      horas: fmtHoras(e.results.propostaHoras),
      viabilidade: e.results.viabilidade,
      roiAnual: fmtBRL(e.results.beneficiosAnuais),
      investimento: fmtBRL(e.results.custoPropostaTotal),
      payback: `${e.results.paybackEstimado.toFixed(1)} meses`,
      custoImplantacao: fmtBRL(Number(e.row?.custo_implantacao ?? 0)),
      sistemas: e.row?.sistemas_utilizados || '—',
      qtdColaboradores: String(e.row?.qtd_colaboradores ?? '—'),
      custoMensal: e.row?.custo_total_mensal ? fmtBRL(Number(e.row.custo_total_mensal)) : '—',
      volumeTransacoes: String(e.row?.volume_transacoes ?? '—'),
      tempoMedioTransacao: e.row?.tempo_medio_transacao ? `${e.row.tempo_medio_transacao} min` : '—',
      cargaHorariaDiaria: e.row?.carga_horaria_diaria ? `${e.row.carga_horaria_diaria}h` : '—',
      mediaDiasMes: String(e.row?.media_dias_mes ?? '—'),
      mediaErrosHumanos: e.row?.media_erros_humanos ? `${e.row.media_erros_humanos}%` : '—',
      percentualDigital: e.row?.percentual_digital ? `${e.row.percentual_digital}%` : '—',
      passoAPasso: formattedPassos[i],
      comentarios: e.row?.comentarios || '—',
      linkEspecificacao: e.row?.link_especificacao || '—',
    })),
  };
}

async function generateWordFromTemplate(data: ProposalData, template: { name: string; base64: string }) {
  // Decode base64 → binary string → Uint8Array
  const binaryStr = atob(template.base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

  const zip = new PizZip(bytes);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: '{{', end: '}}' },
  });

  doc.render(await buildTemplateData(data));

  const out = doc.getZip().generate({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  const url = URL.createObjectURL(out);
  const a = document.createElement('a');
  a.href = url;
  a.download = `proposta_${data.clientName.replace(/\s+/g, '_')}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function generateWord(data: ProposalData) {
  // Use template if available
  const template = await apiGetWordTemplate().catch(() => null);
  if (template) {
    await generateWordFromTemplate(data, template);
    return;
  }

  const PRIMARY_COLOR = '4F46E5';
  const GRAY_COLOR = '64748B';

  const heading = (text: string) => new Paragraph({
    text,
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 400, after: 160 },
    run: { color: PRIMARY_COLOR, bold: true },
  });

  const body = (text: string) => new Paragraph({
    children: [new TextRun({ text, size: 20, color: '1E1E1E' })],
    spacing: { after: 120 },
  });

  const kv = (label: string, value: string) => new Paragraph({
    children: [
      new TextRun({ text: `${label}: `, bold: true, size: 20, color: GRAY_COLOR }),
      new TextRun({ text: value, size: 20 }),
    ],
    spacing: { after: 80 },
  });

  const sections: Paragraph[] = [];

  // Cabeçalho / capa
  sections.push(
    new Paragraph({
      children: [new TextRun({ text: data.titulo, size: 40, bold: true, color: PRIMARY_COLOR })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [new TextRun({ text: data.clientName, size: 28, color: GRAY_COLOR })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [new TextRun({ text: `Gerado em: ${data.dataGeracao}  |  Válido por ${data.validadeDias} dias`, size: 18, color: GRAY_COLOR })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
    }),
    new Paragraph({
      children: [new TextRun({ text: `Responsável: ${data.responsavel}`, size: 18, color: GRAY_COLOR })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
  );

  // Introdução
  if (data.introducao.trim()) {
    sections.push(heading('Introdução'), body(data.introducao));
  }

  // Premissas
  if (data.premises.length > 0) {
    sections.push(heading('Premissas'));
    for (const p of data.premises) {
      sections.push(new Paragraph({
        children: [
          new TextRun({ text: '• ', bold: true, size: 20, color: PRIMARY_COLOR }),
          new TextRun({ text: p, size: 20, color: '1E1E1E' }),
        ],
        spacing: { after: 80 },
      }));
    }
    sections.push(new Paragraph({ text: '', spacing: { after: 120 } }));
  }

  // Sumário
  if (data.estimates.length > 0) {
    sections.push(heading('Automações Propostas'));

    const tableRows = [
      new TableRow({
        children: ['Processo', 'Tipo', 'Horas', 'Viabilidade', 'ROI Anual', 'Investimento'].map(h =>
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 18 })] })],
            shading: { fill: PRIMARY_COLOR },
          })
        ),
        tableHeader: true,
      }),
      ...data.estimates.map(e => new TableRow({
        children: [
          e.nome,
          e.type.toUpperCase(),
          fmtHoras(e.results.propostaHoras),
          e.results.viabilidade,
          fmtBRL(e.results.beneficiosAnuais),
          fmtBRL(e.results.custoPropostaTotal),
        ].map(val => new TableCell({
          children: [new Paragraph({ children: [new TextRun({ text: val, size: 18 })] })],
        })),
      })),
    ];

    sections.push(new Table({
      rows: tableRows,
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
        bottom: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
        left: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
        right: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
        insideH: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
        insideV: { style: BorderStyle.SINGLE, size: 1, color: 'D1D5DB' },
      },
    }) as unknown as Paragraph);
    sections.push(new Paragraph({ text: '', spacing: { after: 200 } }));
  }

  // Detalhes por processo
  for (const est of data.estimates) {
    sections.push(
      new Paragraph({
        children: [new TextRun({ text: `${est.nome} (${est.type.toUpperCase()})`, bold: true, size: 24, color: PRIMARY_COLOR })],
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 300, after: 120 },
      }),
      kv('Área', est.area || '—'),
      kv('Frequência', est.frequencia || '—'),
      kv('Viabilidade', est.results.viabilidade),
      kv('Horas estimadas', fmtHoras(est.results.propostaHoras)),
      kv('ROI Anual', fmtBRL(est.results.beneficiosAnuais)),
      kv('Payback', `${est.results.paybackEstimado.toFixed(1)} meses`),
      kv('Investimento estimado', fmtBRL(est.results.custoPropostaTotal)),
      new Paragraph({ text: '', spacing: { after: 160 } }),
    );
  }

  const doc = new Document({ sections: [{ children: sections }] });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `proposta_${data.clientName.replace(/\s+/g, '_')}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── PPT ───────────────────────────────────────────────────────────────────────

async function generatePPTFromTemplate(data: ProposalData, template: { name: string; base64: string }) {
  const binaryStr = atob(template.base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

  const zip = new PizZip(bytes);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: '{{', end: '}}' },
  });

  doc.render(await buildTemplateData(data));

  const out = doc.getZip().generate({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
  const url = URL.createObjectURL(out);
  const a = document.createElement('a');
  a.href = url;
  a.download = `proposta_${data.clientName.replace(/\s+/g, '_')}.pptx`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function generatePPT(data: ProposalData) {
  const template = await apiGetPPTXTemplate().catch(() => null);
  if (template) {
    await generatePPTFromTemplate(data, template);
    return;
  }
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';

  const PRIMARY = '4F46E5';
  const WHITE = 'FFFFFF';
  const LIGHT = 'F5F7FF';
  const GRAY = '64748B';

  const addTitle = (slide: any, text: string, opts: any = {}) => {
    slide.addText(text, { x: 0.5, y: 0.3, w: '90%', h: 0.8, fontSize: 28, bold: true, color: WHITE, ...opts });
  };

  const addBody = (slide: any, text: string, y: number, opts: any = {}) => {
    slide.addText(text, { x: 0.5, y, w: '90%', h: 0.5, fontSize: 14, color: '1E1E1E', ...opts });
  };

  // ── Slide 1: Capa ──
  const capa = pptx.addSlide();
  capa.background = { color: PRIMARY };
  addTitle(capa, data.titulo, { y: 1.8, fontSize: 34, align: 'center', w: '100%', x: 0 });
  capa.addText(data.clientName, { x: 0, y: 2.8, w: '100%', h: 0.6, fontSize: 20, color: 'C7D2FE', align: 'center' });
  capa.addText(`Gerado em ${data.dataGeracao}  |  Válido por ${data.validadeDias} dias`, {
    x: 0, y: 3.6, w: '100%', h: 0.4, fontSize: 12, color: 'C7D2FE', align: 'center',
  });
  capa.addText(`Responsável: ${data.responsavel}`, {
    x: 0, y: 4.1, w: '100%', h: 0.4, fontSize: 12, color: 'C7D2FE', align: 'center',
  });

  // ── Slide 2: Agenda ──
  if (data.estimates.length > 0) {
    const agenda = pptx.addSlide();
    agenda.background = { color: LIGHT };
    agenda.addText('Agenda', { x: 0.5, y: 0.3, w: '90%', h: 0.7, fontSize: 26, bold: true, color: PRIMARY });
    agenda.addShape('line' as any, { x: 0.5, y: 1.0, w: 12, h: 0, line: { color: PRIMARY, width: 2 } });

    data.estimates.forEach((e, i) => {
      agenda.addText(`${i + 1}.  ${e.nome}  (${e.type.toUpperCase()})`, {
        x: 0.7, y: 1.3 + i * 0.55, w: '85%', h: 0.5, fontSize: 14, color: '1E1E1E', bullet: false,
      });
    });
  }

  // ── Slide 3: Sumário executivo ──
  if (data.estimates.length > 0) {
    const totalHoras = data.estimates.reduce((s, e) => s + (typeof e.results.propostaHoras === 'number' ? e.results.propostaHoras : 0), 0);
    const totalROI = data.estimates.reduce((s, e) => s + e.results.beneficiosAnuais, 0);
    const totalCusto = data.estimates.reduce((s, e) => s + e.results.custoPropostaTotal, 0);

    const sumSlide = pptx.addSlide();
    sumSlide.background = { color: WHITE };
    sumSlide.addText('Sumário Executivo', { x: 0.5, y: 0.2, w: '90%', h: 0.7, fontSize: 24, bold: true, color: PRIMARY });
    sumSlide.addShape('line' as any, { x: 0.5, y: 0.9, w: 12, h: 0, line: { color: PRIMARY, width: 2 } });

    const cards = [
      { label: 'Automações', value: String(data.estimates.length) },
      { label: 'Total de Horas', value: `${totalHoras.toFixed(0)}h` },
      { label: 'ROI Anual Total', value: fmtBRL(totalROI) },
      { label: 'Investimento Total', value: fmtBRL(totalCusto) },
    ];

    cards.forEach((c, i) => {
      const x = 0.4 + i * 3.2;
      sumSlide.addShape('rect' as any, { x, y: 1.2, w: 3.0, h: 1.4, fill: { color: LIGHT }, line: { color: 'D1D5DB' } });
      sumSlide.addText(c.value, { x, y: 1.35, w: 3.0, h: 0.7, fontSize: 20, bold: true, color: PRIMARY, align: 'center' });
      sumSlide.addText(c.label, { x, y: 2.1, w: 3.0, h: 0.4, fontSize: 11, color: GRAY, align: 'center' });
    });

    // Tabela
    const rows = [
      [
        { text: 'Processo', options: { bold: true, fill: PRIMARY, color: WHITE, fontSize: 11 } },
        { text: 'Tipo', options: { bold: true, fill: PRIMARY, color: WHITE, fontSize: 11 } },
        { text: 'Horas', options: { bold: true, fill: PRIMARY, color: WHITE, fontSize: 11 } },
        { text: 'Viabilidade', options: { bold: true, fill: PRIMARY, color: WHITE, fontSize: 11 } },
        { text: 'ROI Anual', options: { bold: true, fill: PRIMARY, color: WHITE, fontSize: 11 } },
        { text: 'Investimento', options: { bold: true, fill: PRIMARY, color: WHITE, fontSize: 11 } },
      ],
      ...data.estimates.map(e => [
        { text: e.nome, options: { fontSize: 10 } },
        { text: e.type.toUpperCase(), options: { fontSize: 10 } },
        { text: fmtHoras(e.results.propostaHoras), options: { fontSize: 10 } },
        { text: e.results.viabilidade, options: { fontSize: 10 } },
        { text: fmtBRL(e.results.beneficiosAnuais), options: { fontSize: 10 } },
        { text: fmtBRL(e.results.custoPropostaTotal), options: { fontSize: 10 } },
      ]),
    ];

    sumSlide.addTable(rows as any, {
      x: 0.4, y: 2.8, w: 12.5, colW: [3.5, 0.9, 1.0, 1.7, 2.2, 2.2],
      border: { type: 'solid', color: 'D1D5DB', pt: 0.5 },
      rowH: 0.38,
    });
  }

  // ── Slides por processo ──
  for (const est of data.estimates) {
    const slide = pptx.addSlide();
    slide.background = { color: WHITE };

    // Header colorido
    slide.addShape('rect' as any, { x: 0, y: 0, w: '100%', h: 1.2, fill: { color: PRIMARY } });
    slide.addText(est.nome, { x: 0.5, y: 0.15, w: '80%', h: 0.6, fontSize: 22, bold: true, color: WHITE });
    slide.addText(est.type.toUpperCase(), { x: 0.5, y: 0.7, w: 2, h: 0.4, fontSize: 12, color: 'C7D2FE' });
    if (est.area) slide.addText(est.area, { x: 2.5, y: 0.7, w: 5, h: 0.4, fontSize: 12, color: 'C7D2FE' });

    // Métricas em cards
    const metrics = [
      { label: 'Horas', value: fmtHoras(est.results.propostaHoras) },
      { label: 'ROI Anual', value: fmtBRL(est.results.beneficiosAnuais) },
      { label: 'Payback', value: `${est.results.paybackEstimado.toFixed(1)} meses` },
      { label: 'Investimento', value: fmtBRL(est.results.custoPropostaTotal) },
    ];

    metrics.forEach((m, i) => {
      const x = 0.4 + i * 3.2;
      slide.addShape('rect' as any, { x, y: 1.4, w: 3.0, h: 1.2, fill: { color: LIGHT }, line: { color: 'D1D5DB' } });
      slide.addText(m.value, { x, y: 1.5, w: 3.0, h: 0.6, fontSize: 16, bold: true, color: PRIMARY, align: 'center' });
      slide.addText(m.label, { x, y: 2.15, w: 3.0, h: 0.35, fontSize: 10, color: GRAY, align: 'center' });
    });

    // Viabilidade badge
    const vColor = est.results.viabilidade === 'Viável' ? '059669' : 'DC2626';
    slide.addShape('rect' as any, { x: 0.4, y: 2.85, w: 3, h: 0.55, fill: { color: vColor }, line: { color: vColor } });
    slide.addText(est.results.viabilidade, { x: 0.4, y: 2.85, w: 3, h: 0.55, fontSize: 13, bold: true, color: WHITE, align: 'center' });

    // Frequência
    if (est.frequencia) {
      slide.addText(`Frequência: ${est.frequencia}`, { x: 3.6, y: 2.95, w: 6, h: 0.4, fontSize: 12, color: GRAY });
    }
  }

  // ── Slide final: Próximos passos ──
  const final = pptx.addSlide();
  final.background = { color: PRIMARY };
  final.addText('Próximos Passos', { x: 0, y: 1.5, w: '100%', h: 0.9, fontSize: 30, bold: true, color: WHITE, align: 'center' });
  final.addText('Entre em contato para avançar com a proposta', { x: 0, y: 2.6, w: '100%', h: 0.5, fontSize: 16, color: 'C7D2FE', align: 'center' });
  final.addText(data.responsavel, { x: 0, y: 3.3, w: '100%', h: 0.5, fontSize: 14, color: 'C7D2FE', align: 'center' });

  await pptx.writeFile({ fileName: `proposta_${data.clientName.replace(/\s+/g, '_')}.pptx` });
}
