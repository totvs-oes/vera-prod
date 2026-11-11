import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AIInputs,
  AIResults,
  PADRAO_ERP_OPTIONS,
  RACIOCINIO_OPTIONS,
  ENTRADA_DADOS_OPTIONS,
  ESTABILIDADE_OPTIONS,
  CAPTCHA_OPTIONS,
  FREQUENCIA_OPTIONS,
  ESCANEADOS_OPTIONS,
  AI_APRENDIZADO_OPTIONS,
  AI_ETAPAS_OPTIONS,
  AI_DIFICULDADE_OPTIONS,
  AI_APLICACOES_OPTIONS,
  AI_APIS_OPTIONS,
  AI_NAO_ESTRUTURADO_OPTIONS,
  VEREDITO_OPTIONS,
  SCORECARD_CRITERIOS,
  blankAnaliseTecnica,
  deriveAnaliseTecnica,
} from './ai-calculator';

// PDF da Calculadora de Viabilidade (LYNN IA) para apresentação ao cliente.
// Montado a partir dos dados (não de screenshot) para garantir que a precificação fique de fora:
// Valor Recorrente (custoMedioRPA), Custo de Implantação (custoImplantacao) e o Payback, que é
// derivado do recorrente e permitiria recalculá-lo a partir do Retorno Anual. A Memória de
// Cálculo também não entra (uso interno).

const PRIMARY = [79, 70, 229] as [number, number, number]; // indigo-600
const GRAY = [100, 116, 139] as [number, number, number];
const M = 14;

// Helvetica (WinAnsi) não renderiza alguns símbolos (ex.: textos colados de outros editores)
const pdfSafe = (s: string) =>
  s.replace(/−/g, '-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/→/g, '->').replace(/—/g, '-');

const fmtN = (v: number, dec = 2) => v.toLocaleString('pt-BR', { maximumFractionDigits: dec });
const fmtBRL = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtPct = (v: number) => `${(v * 100).toFixed(1)}%`;
const fmtHoras = (v: number | string) => (typeof v === 'number' ? `${fmtN(v, 1)}h` : v || '-');
const txt = (v: string | undefined | null) => (v && v.trim() ? v.trim() : '-');
const opt = (options: { value: string; label: string }[], value: string) =>
  options.find((o) => o.value === value)?.label ?? txt(value);

const lastY = (doc: jsPDF) => (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

export function buildAIViabilityPDF(inputs: AIInputs, results: AIResults): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > H - 18) { doc.addPage(); y = 20; }
  };

  const sectionTitle = (title: string) => {
    ensureSpace(20);
    doc.setFillColor(245, 247, 255);
    doc.roundedRect(M, y, W - M * 2, 8, 2, 2, 'F');
    doc.setTextColor(...PRIMARY);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(pdfSafe(title), M + 4, y + 5.5);
    y += 11;
  };

  const kvTable = (rows: [string, string][]) => {
    autoTable(doc, {
      startY: y,
      body: rows.map(([k, v]) => [pdfSafe(k), pdfSafe(v)]),
      theme: 'plain',
      bodyStyles: { fontSize: 8.5, cellPadding: 1.8, textColor: [30, 30, 30] },
      columnStyles: { 0: { cellWidth: 70, fontStyle: 'bold', textColor: GRAY } },
      alternateRowStyles: { fillColor: [248, 249, 252] },
      margin: { left: M, right: M },
    });
    y = lastY(doc) + 8;
  };

  const textBlock = (label: string, value: string | undefined) => {
    const lines = doc.splitTextToSize(pdfSafe(txt(value)), W - M * 2);
    ensureSpace(10 + Math.min(lines.length, 3) * 4.5);
    doc.setTextColor(...GRAY);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.text(pdfSafe(label), M, y);
    y += 5;
    doc.setTextColor(30, 30, 30);
    doc.setFont('helvetica', 'normal');
    for (const line of lines) {
      ensureSpace(5);
      doc.text(line, M, y);
      y += 4.5;
    }
    y += 3;
  };

  // ── CAPA ──
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, W, 52, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Avaliação de Viabilidade - LYNN IA', W / 2, 22, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text(pdfSafe(`${txt(inputs.nomeAgente)}  |  ${txt(inputs.cliente)}`), W / 2, 33, { align: 'center' });
  doc.setFontSize(9);
  doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`, W / 2, 42, { align: 'center' });
  y = 62;

  // ── RESUMO ──
  sectionTitle('Resumo');
  autoTable(doc, {
    startY: y,
    head: [['Viabilidade', '% Automação', '% Esforço', 'Proposta de Horas', 'Sustentação', 'Retorno Anual']],
    body: [[
      results.viabilidade || 'Pendente',
      fmtPct(results.percentualAutomacao),
      `${fmtPct(results.percentualEsforco)} (${results.esforco})`,
      fmtHoras(results.propostaHoras),
      fmtHoras(results.horasSustentacao),
      fmtBRL(results.beneficiosAnuais),
    ]],
    headStyles: { fillColor: PRIMARY, fontSize: 8, fontStyle: 'bold', halign: 'center' },
    bodyStyles: { fontSize: 8.5, halign: 'center', fontStyle: 'bold' },
    margin: { left: M, right: M },
  });
  y = lastY(doc) + 10;

  // ── INFORMAÇÕES ──
  sectionTitle('Informações');
  kvTable([
    ['Cliente', txt(inputs.cliente)],
    ['Área / Departamento', txt(inputs.area)],
    ['Responsável', txt(inputs.responsavel)],
    ['Nome do Agente de IA', txt(inputs.nomeAgente)],
    ['Sistemas Utilizados', txt(inputs.sistemasUtilizados.split(',').map((s) => s.trim()).filter(Boolean).join(', '))],
    ['Cliente já possui as APIs?', txt(inputs.clienteJaPossuiApis)],
    ['Link da Especificação Funcional', txt(inputs.linkEspecificacao)],
    ['Padrão do ERP?', opt(PADRAO_ERP_OPTIONS, inputs.padraoERP)],
  ]);
  if (inputs.passoAPasso?.trim()) textBlock('Passo a Passo do Processo', inputs.passoAPasso);

  // ── VIABILIDADE ──
  sectionTitle('Viabilidade');
  kvTable([
    ['Nível de Raciocínio Necessário', opt(RACIOCINIO_OPTIONS, inputs.nivelRaciocinio)],
    ['Entrada de Dados', opt(ENTRADA_DADOS_OPTIONS, inputs.entradaDados)],
    ['Estabilidade do Processo', opt(ESTABILIDADE_OPTIONS, inputs.estabilidadeProcesso)],
    ['Estabilidade dos Sistemas', opt(ESTABILIDADE_OPTIONS, inputs.estabilidadeSistemas)],
    ['Necessidade de Autenticação Avançada?', opt(CAPTCHA_OPTIONS, inputs.autenticacaoAvancada)],
    ['Viabilidade Geral', results.viabilidade || 'Pendente'],
    ['Resultado da Viabilidade (Score)', fmtN(results.resultadoViabilidade)],
  ]);
  if (results.recomendacaoAutenticacao) textBlock('Recomendação', results.recomendacaoAutenticacao);

  // ── MÉTRICAS ──
  sectionTitle('Métricas do Processo');
  kvTable([
    ['Frequência do Processo', opt(FREQUENCIA_OPTIONS, inputs.frequencia)],
    ['Volume de Transações', fmtN(inputs.volumeTransacoes, 0)],
    ['Tempo Médio por Transação', `${fmtN(inputs.tempoMedioTransacao)} min`],
    ['Quantidade de Colaboradores', fmtN(inputs.qtdColaboradores, 0)],
    ['Custo Total Mensal da Área', fmtBRL(inputs.custoTotalMensal)],
    ['Média de Erros Humanos', `${fmtN(inputs.mediaErrosHumanos)}%`],
    ['Carga Horária Diária', `${fmtN(inputs.cargaHorariaDiaria)}h`],
    ['Média de Dias Úteis no Mês', fmtN(inputs.mediaDiasMes, 0)],
    ['Custo de Retrabalho', fmtBRL(results.custoRetrabalho)],
    ['Horas Investidas', fmtHoras(results.horasInvestidas)],
    ['Custo Médio dos Envolvidos', fmtBRL(results.custoMedioEnvolvidos)],
    ['FTE Investido', fmtN(results.fteInvestido, 3)],
    ['Custo da Transação', fmtBRL(results.custoTransacao)],
    ['Transações por FTE', fmtN(results.transacoesPorFTE)],
  ]);

  // ── COMPLEXIDADE ──
  sectionTitle('Complexidade');
  kvTable([
    ['Necessita Aprendizado Contínuo?', opt(AI_APRENDIZADO_OPTIONS, inputs.aprendizadoContinuo)],
    ['Quantidade de Etapas', opt(AI_ETAPAS_OPTIONS, inputs.qtdEtapas)],
    ['Dificuldade das Decisões', opt(AI_DIFICULDADE_OPTIONS, inputs.dificuldadeDecisoes)],
    ['Casos Incompletos', `${fmtN(inputs.mediaCasosIncompletos)}%`],
    ['Nº de Aplicações / Sistemas', opt(AI_APLICACOES_OPTIONS, inputs.qtdAplicacoes)],
    ['APIs e Serviços Externos Integrados', opt(AI_APIS_OPTIONS, inputs.apisIntegrados)],
    ['% Dados de Entrada Digital', `${fmtN(inputs.percentualDigital)}%`],
    ['Dados Escaneados (OCR)', opt(ESCANEADOS_OPTIONS, inputs.dadosEscaneados)],
    ['% Dados Não Estruturados', opt(AI_NAO_ESTRUTURADO_OPTIONS, inputs.percentualNaoEstruturado)],
  ]);

  // ── ESTIMATIVA (sem Valor Recorrente, Custo de Implantação e Payback) ──
  sectionTitle('Estimativa');
  kvTable([
    ['Base de Horas de Dev', fmtHoras(results.horasDevBase)],
    ['Documentação', fmtHoras(inputs.documentacao)],
    ['Homologação', fmtHoras(inputs.homologacao)],
    ['Operação Assistida', fmtHoras(inputs.operacaoAssistida)],
    ['Acréscimo', fmtHoras(inputs.acrescimoHoras)],
    ['Margem', `${fmtN(inputs.margemPercentual)}% (${fmtHoras(results.horasMargem)})`],
    ['Proposta de Horas p/ Automação', fmtHoras(results.propostaHoras)],
    ['% Horas Convertidas p/ Sustentação', `${fmtN(inputs.percentualSustentacao)}%`],
    ['Horas de Sustentação', fmtHoras(results.horasSustentacao)],
    ['Sustentação Diária', `${fmtN(results.sustentacaoDiariaMin, 1)} min`],
    ['Estimativa de Retorno Mensal', fmtBRL(results.beneficiosMensais)],
    ['Estimativa de Retorno Anual', fmtBRL(results.beneficiosAnuais)],
  ]);
  if (inputs.comentarios?.trim()) textBlock('Comentários Adicionais', inputs.comentarios);

  // ── ANÁLISE TÉCNICA ──
  const a = inputs.analiseTecnica ?? blankAnaliseTecnica();
  const derived = deriveAnaliseTecnica(a);
  sectionTitle('Análise Técnica');
  kvTable([
    ['Veredito', opt(VEREDITO_OPTIONS, a.veredito)],
    ['Senioridade Recomendada', derived.senioridade],
    ['Total de Pontos (Score)', String(derived.score)],
    ['Estimativa de Esforço', `${derived.esforcoHoras} horas`],
  ]);
  textBlock('Justificativa', a.justificativa);
  textBlock('Sugestão de PoC', a.sugestaoPoC);
  textBlock('Escopo', a.escopo);
  textBlock('Premissas', a.premissas);
  textBlock('Restrições', a.restricoes);
  textBlock('Dinâmica de Execução', a.dinamicaExecucao);
  textBlock('Análise Passo a Passo', a.analisePassoAPasso);

  ensureSpace(30);
  autoTable(doc, {
    startY: y,
    head: [['Critério', 'Nota', 'Justificativa']],
    body: SCORECARD_CRITERIOS.map((c, i) => {
      const item = a.scorecard[i];
      return [`${i + 1}. ${c}`, item?.nota != null ? String(item.nota) : '-', pdfSafe(txt(item?.justificativa))];
    }),
    foot: [['Total', String(derived.score), `${derived.esforcoHoras} h`]],
    headStyles: { fillColor: PRIMARY, fontSize: 8, fontStyle: 'bold' },
    footStyles: { fillColor: [240, 240, 255], textColor: [30, 30, 30], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 0: { cellWidth: 55 }, 1: { cellWidth: 15, halign: 'center' } },
    margin: { left: M, right: M },
  });
  y = lastY(doc) + 8;
  textBlock('Impedimentos (Bloqueios Atuais)', a.impedimentos);
  textBlock('Riscos e Pontos de Atenção', a.riscos);

  // ── RODAPÉ ──
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    doc.setFont('helvetica', 'normal');
    doc.text('Assessment baseado em metodologia de mensuração de esforço', M, H - 8);
    doc.text(`Página ${i} de ${pages}`, W - M, H - 8, { align: 'right' });
  }

  return doc;
}

export function exportAIViabilityPDF(inputs: AIInputs, results: AIResults) {
  const slug = (s: string) => s.trim().replace(/[^\w-]+/g, '_').replace(/_+/g, '_') || 'sem_nome';
  buildAIViabilityPDF(inputs, results).save(`viabilidade_${slug(inputs.cliente)}_${slug(inputs.nomeAgente)}.pdf`);
}
