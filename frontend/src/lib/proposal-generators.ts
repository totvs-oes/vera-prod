import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle } from 'docx';
import PptxGenJS from 'pptxgenjs';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import mammoth from 'mammoth';
import html2canvas from 'html2canvas';
import { calculateRPA } from './rpa-calculator';
import { calculateAI, deriveAnaliseTecnica, VEREDITO_OPTIONS, SCORECARD_CRITERIOS } from './ai-calculator';
import { apiGetPPTXTemplate, apiAIChat } from './api';

export interface ProposalData {
  clientName: string;
  titulo: string;
  responsavel: string;
  validadeDias: number;
  introducao: string;
  condicoesComerciais: string;
  premissasAdicionais: string;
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
      custoMedioRPA: Number(row.custo_medio_rpa ?? 0),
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

export async function generatePDF(data: ProposalData, template?: { name: string; base64: string } | null) {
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

  // ── CONDIÇÕES COMERCIAIS ──
  if (data.condicoesComerciais.trim()) {
    if (y > 240) { doc.addPage(); y = 20; }
    doc.setTextColor(...PRIMARY);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Condições Comerciais', 14, y);
    y += 6;

    doc.setTextColor(30, 30, 30);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    const ccLines = doc.splitTextToSize(data.condicoesComerciais, W - 28);
    doc.text(ccLines, 14, y);
    y += ccLines.length * 5 + 10;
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

function parsePassos(formatted: string): Record<string, string> {
  const lines = formatted
    .split('\n')
    .map(l => l.replace(/^\d+\.\s*/, '').trim())
    .filter(l => l && l !== '—');
  const result: Record<string, string> = {};
  for (let i = 1; i <= 10; i++) {
    result[`passo${i}`] = lines[i - 1] ?? '';
  }
  return result;
}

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
    condicoesComerciais: data.condicoesComerciais,
    premissasAdicionais: data.premissasAdicionais,
    totalProcessos: String(data.estimates.length),
    totalHoras: `${totalHoras.toFixed(0)}h`,
    totalROI: fmtBRL(totalROI),
    totalInvestimento: fmtBRL(totalCusto),
    premissasFormatadas,
    premises: data.premises.map(texto => ({ texto })),
    estimates: data.estimates.map((e, i) => {
      // Análise Técnica (JSONB por estimativa) — exposta como variáveis dentro de {{#estimates}}.
      const at = (e.row?.analise_tecnica ?? {}) as Partial<import('./ai-calculator').AnaliseTecnica>;
      const atd = deriveAnaliseTecnica(at as import('./ai-calculator').AnaliseTecnica);
      return {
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
        ...parsePassos(formattedPassos[i]),
        comentarios: e.row?.comentarios || '—',
        linkEspecificacao: e.row?.link_especificacao || '—',
        // ── Análise Técnica ──────────────────────────────────────────────────────────────
        veredito: VEREDITO_OPTIONS.find(o => o.value === at.veredito)?.label ?? '—',
        justificativaViabilidade: at.justificativa || '—',
        sugestaoPoC: at.sugestaoPoC || '—',
        escopo: at.escopo || '—',
        premissasTecnicas: at.premissas || '—',
        restricoes: at.restricoes || '—',
        dinamicaExecucao: at.dinamicaExecucao || '—',
        analiseTecnicaPassoAPasso: at.analisePassoAPasso || '—',
        impedimentos: at.impedimentos || '—',
        riscos: at.riscos || '—',
        scoreTecnico: String(atd.score),
        esforcoHoras: `${atd.esforcoHoras}h`,
        senioridade: atd.senioridade || '—',
        scorecard: (at.scorecard ?? []).map((it, idx) => ({
          criterio: SCORECARD_CRITERIOS[idx] ?? `Critério ${idx + 1}`,
          nota: it?.nota != null ? String(it.nota) : '—',
          justificativa: it?.justificativa || '—',
        })),
      };
    }),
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

export async function generateWord(data: ProposalData, template?: { name: string; base64: string } | null) {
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

  // Premissas Adicionais
  if (data.premissasAdicionais.trim()) {
    sections.push(heading('Premissas Adicionais'), body(data.premissasAdicionais));
  }

  // Condições Comerciais
  if (data.condicoesComerciais.trim()) {
    sections.push(heading('Condições Comerciais'), body(data.condicoesComerciais));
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

function addPerProcessSlides(pptx: PptxGenJS, estimates: EstimateItem[]) {
  const PRIMARY = '4F46E5';
  const WHITE = 'FFFFFF';
  const LIGHT = 'F5F7FF';
  const GRAY = '64748B';
  const DARK = '1E293B';

  for (const est of estimates) {
    const rawPasso = est.row?.passo_a_passo || '';
    const passos = rawPasso
      .split('\n')
      .map((l: string) => l.replace(/^\d+[\.\)]\s*/, '').trim())
      .filter((l: string) => l && l !== '—');

    if (passos.length > 0) {
      const ppSlide = pptx.addSlide();
      ppSlide.addShape('rect' as any, { x: 0, y: 0, w: '100%', h: 1.1 });
      ppSlide.addText(est.nome, { x: 0.5, y: 0.1, w: '75%', h: 0.55, fontSize: 20, bold: true, color: WHITE });
      ppSlide.addText('Passo a Passo do Processo', { x: 0.5, y: 0.65, w: '75%', h: 0.35, fontSize: 12, color: 'C7D2FE' });

      const PER_ROW = Math.min(passos.length, 10);
      const ROWS = Math.ceil(passos.length / PER_ROW);
      const MARGIN_X = 1.5, START_Y = 1.25, ARROW_W = 0.28;
      const AVAIL_W = 26 - MARGIN_X * 2;
      const rawBOX_W = (AVAIL_W - ARROW_W * (PER_ROW - 1)) / PER_ROW;
      const BOX_W = passos.length === 1 ? Math.min(rawBOX_W, 4.0) : rawBOX_W;
      const BOX_H = ROWS === 1 ? 1.2 : ROWS === 2 ? 1.6 : 2.5;
      const BADGE_R = 0.22, GAP_Y = 0.28;

      passos.forEach((texto: string, idx: number) => {
        const row = Math.floor(idx / PER_ROW);
        const col = idx % PER_ROW;
        const x = MARGIN_X + col * (BOX_W + ARROW_W);
        const y = START_Y + row * (BOX_H + GAP_Y + BADGE_R * 2);

        ppSlide.addShape('roundRect' as any, {
          x, y: y + BADGE_R, w: BOX_W, h: BOX_H,
          fill: { color: LIGHT }, line: {  width: 1.2 }, rectRadius: 0.08,
        });
        ppSlide.addShape('ellipse' as any, {
          x: x + BOX_W / 2 - BADGE_R, y, w: BADGE_R * 2, h: BADGE_R * 2,
          fill: { color: WHITE }, line: { color: DARK, width: 1 },
        });
        ppSlide.addText(String(idx + 1), {
          x: x + BOX_W / 2 - BADGE_R, y, w: BADGE_R * 2, h: BADGE_R * 2,
          fontSize: 9, bold: true, color: DARK, align: 'center', valign: 'middle',
        });
        ppSlide.addText(texto, {
          x: x + 0.1, y: y + BADGE_R + 0.1, w: BOX_W - 0.2, h: BOX_H - 0.18,
          fontSize: 11, color: '1E293B', align: 'center', valign: 'middle', wrap: true,
        });
        const isLastInRow = col === PER_ROW - 1 || idx === passos.length - 1;
        if (!isLastInRow) {
          ppSlide.addShape('rightArrow' as any, {
            x: x + BOX_W, y: y + BADGE_R + BOX_H / 2 - 0.12, w: ARROW_W, h: 0.24,
            fill: { color: PRIMARY }, line: { color: PRIMARY, width: 0 },
          });
        }
      });
    }
  }
}

// Merges dynamic slides into the rendered base, replacing the {{processos}} marker slide.
// Falls back to inserting before the last slide if the marker is not found.
async function mergePptxAtMarker(rawZip: PizZip, renderedBuffer: ArrayBuffer, dynBuffer: ArrayBuffer): Promise<ArrayBuffer> {
  const baseZip = new PizZip(renderedBuffer);
  const dynZip = new PizZip(dynBuffer);

  let baseRels = baseZip.file('ppt/_rels/presentation.xml.rels')!.asText();
  let basePres = baseZip.file('ppt/presentation.xml')!.asText();

  const slide1Rels = baseZip.file('ppt/slides/_rels/slide1.xml.rels')?.asText() ?? '';
  const layoutRef = slide1Rels.match(/Target="(\.\.\/slideLayouts\/[^"]+)"/)?.[1]
    ?? '../slideLayouts/slideLayout1.xml';

  // Build rId→file map for base (rendered)
  const rIdToFile: Record<string, string> = {};
  for (const m of [...baseRels.matchAll(/Id="(rId\d+)"[^>]*Target="slides\/([^"]+)"/g)]) rIdToFile[m[1]] = m[2];

  // Find {{processos}} marker position using the raw (pre-render) zip
  const rawRels = rawZip.file('ppt/_rels/presentation.xml.rels')?.asText() ?? '';
  const rawPres = rawZip.file('ppt/presentation.xml')?.asText() ?? '';
  const rawRIdToFile: Record<string, string> = {};
  for (const m of [...rawRels.matchAll(/Id="(rId\d+)"[^>]*Target="slides\/([^"]+)"/g)]) rawRIdToFile[m[1]] = m[2];
  const rawOrderedRIds = [...rawPres.matchAll(/<p:sldId\b[^>]*r:id="(rId\d+)"/g)].map(m => m[1]);

  let markerIdx = -1;
  for (let i = 0; i < rawOrderedRIds.length; i++) {
    const xml = rawZip.file(`ppt/slides/${rawRIdToFile[rawOrderedRIds[i]] ?? ''}`)?.asText() ?? '';
    if (/\{\{[^}]*processos/.test(xml)) { markerIdx = i; break; }
  }

  // Max IDs
  const rIdNums = [...baseRels.matchAll(/Id="rId(\d+)"/g)].map(m => +m[1]);
  let maxRId = Math.max(0, ...rIdNums);
  const sldIdNums = [...basePres.matchAll(/<p:sldId\b[^>]*\bid="(\d+)"/g)].map(m => +m[1]);
  let maxSldId = Math.max(255, ...sldIdNums);
  const baseSlideCt = [...baseRels.matchAll(/Type="[^"]*\/slide"/g)].length;

  // Dynamic slide files
  const dynRels = dynZip.file('ppt/_rels/presentation.xml.rels')!.asText();
  const dynFiles = [...dynRels.matchAll(/Target="slides\/(slide\d+\.xml)"/g)].map(m => m[1]);

  const newRelEntries: string[] = [];
  const newSldIdXml: string[] = [];

  for (let i = 0; i < dynFiles.length; i++) {
    const newNum = baseSlideCt + i + 1;
    const newFile = `slide${newNum}.xml`;
    const newRId = `rId${++maxRId}`;
    const newId = ++maxSldId;

    baseZip.file(`ppt/slides/${newFile}`, dynZip.file(`ppt/slides/${dynFiles[i]}`)!.asText());
    baseZip.file(
      `ppt/slides/_rels/${newFile}.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="${layoutRef}"/></Relationships>`
    );
    newRelEntries.push(`<Relationship Id="${newRId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/${newFile}"/>`);
    newSldIdXml.push(`<p:sldId id="${newId}" r:id="${newRId}"/>`);
  }

  baseRels = baseRels.replace('</Relationships>', newRelEntries.join('') + '</Relationships>');

  // Get all sldId entries in order — handle both self-closing and element with children
  const allSldIds = [
    ...basePres.matchAll(/<p:sldId\b(?:[^>]*\/>|[^>]*>[\s\S]*?<\/p:sldId>)/g),
  ].map(m => m[0]);

  console.log('[mergePptxAtMarker] markerIdx:', markerIdx, 'allSldIds count:', allSldIds.length, 'dynFiles:', dynFiles.length);

  if (markerIdx >= 0 && markerIdx < allSldIds.length) {
    // Replace marker slide with dynamic slides
    const markerEntry = allSldIds[markerIdx];
    const markerRId = markerEntry.match(/r:id="(rId\d+)"/)?.[1];
    if (markerRId) {
      const markerFile = rIdToFile[markerRId];
      if (markerFile) {
        try { baseZip.remove(`ppt/slides/${markerFile}`); } catch {}
        try { baseZip.remove(`ppt/slides/_rels/${markerFile}.rels`); } catch {}
      }
      baseRels = baseRels.replace(new RegExp(`<Relationship[^>]*Id="${markerRId}"[^/]*/>`), '');
    }
    const newEntries = [...allSldIds];
    newEntries.splice(markerIdx, 1, ...newSldIdXml);
    basePres = basePres.replace(
      /<p:sldIdLst>[\s\S]*?<\/p:sldIdLst>/,
      `<p:sldIdLst>${newEntries.join('')}</p:sldIdLst>`
    );
  } else {
    // Fallback: append dynamic slides at end of sldIdLst
    basePres = basePres.replace('</p:sldIdLst>', newSldIdXml.join('') + '</p:sldIdLst>');
  }

  baseZip.file('ppt/_rels/presentation.xml.rels', baseRels);
  baseZip.file('ppt/presentation.xml', basePres);

  return baseZip.generate({ type: 'arraybuffer' }) as ArrayBuffer;
}

async function generatePPTFromTemplate(data: ProposalData, template: { name: string; base64: string }) {
  debugger
  const binaryStr = atob(template.base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

  const rawZip = new PizZip(bytes);   // kept to detect {{processos}} position
  const renderZip = new PizZip(bytes); // used for docxtemplater rendering

  const doc = new Docxtemplater(renderZip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: '{{', end: '}}' },
    nullGetter: () => '',
  });
  doc.render(await buildTemplateData(data));
  const renderedBuffer = doc.getZip().generate({ type: 'arraybuffer' }) as ArrayBuffer;

  const dynPptx = new PptxGenJS();
  dynPptx.layout = 'LAYOUT_WIDE';
  addPerProcessSlides(dynPptx, data.estimates);
  const dynBuffer = await (dynPptx as any).write('arraybuffer') as ArrayBuffer;

  const mergedBuffer = await mergePptxAtMarker(rawZip, renderedBuffer, dynBuffer);

  const blob = new Blob([mergedBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `proposta_${data.clientName.replace(/\s+/g, '_')}.pptx`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function generatePPT(data: ProposalData) {
  const template = await apiGetPPTXTemplate().catch((e) => {
    console.warn('[generatePPT] falha ao buscar template PPTX:', e);
    return null;
  });
  console.log('[generatePPT] template encontrado:', !!template, template?.name);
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
  addPerProcessSlides(pptx, data.estimates);

  // ── Slide: Premissas Adicionais ──
  if (data.premissasAdicionais.trim()) {
    const paSlide = pptx.addSlide();
    paSlide.addText('Premissas Adicionais', { x: 0.5, y: 0.2, w: '90%', h: 0.7, fontSize: 24, bold: true, color: PRIMARY });
    paSlide.addShape('line' as any, { x: 0.5, y: 0.9, w: 12, h: 0, line: { color: PRIMARY, width: 2 } });
    paSlide.addText(data.premissasAdicionais, {
      x: 0.5, y: 1.1, w: 12.3, h: 5.5,
      fontSize: 13, color: '1E293B', valign: 'top', wrap: true,
    });
  }

  // ── Slide: Condições Comerciais ──
  if (data.condicoesComerciais.trim()) {
    const ccSlide = pptx.addSlide();
    ccSlide.addText('Condições Comerciais', { x: 0.5, y: 0.2, w: '90%', h: 0.7, fontSize: 24, bold: true, color: PRIMARY });
    ccSlide.addShape('line' as any, { x: 0.5, y: 0.9, w: 12, h: 0, line: { color: PRIMARY, width: 2 } });
    ccSlide.addText(data.condicoesComerciais, {
      x: 0.5, y: 1.1, w: 12.3, h: 5.5,
      fontSize: 13, color: '1E293B', valign: 'top', wrap: true,
    });
  }

  // ── Slide final: Próximos passos ──
  const final = pptx.addSlide();
  final.addText('Próximos Passos', { x: 0, y: 1.5, w: '100%', h: 0.9, fontSize: 30, bold: true, color: WHITE, align: 'center' });
  final.addText('Entre em contato para avançar com a proposta', { x: 0, y: 2.6, w: '100%', h: 0.5, fontSize: 16, color: 'C7D2FE', align: 'center' });
  final.addText(data.responsavel, { x: 0, y: 3.3, w: '100%', h: 0.5, fontSize: 14, color: 'C7D2FE', align: 'center' });

  await pptx.writeFile({ fileName: `proposta_${data.clientName.replace(/\s+/g, '_')}.pptx` });
}
