import { RPAInputs, RPAResults, FREQUENCIA_OPTIONS, DECISAO_OPTIONS, ENTRADA_DADOS_OPTIONS, ESTABILIDADE_OPTIONS, PICOS_OPTIONS, ETAPAS_OPTIONS, DIFICULDADE_OPTIONS, APLICACOES_OPTIONS, TIPOS_ACOES_OPTIONS, ESCANEADOS_OPTIONS } from "./rpa-calculator";
import { AIInputs, AIResults, PADRAO_ERP_OPTIONS, RACIOCINIO_OPTIONS, AI_APRENDIZADO_OPTIONS, AI_ETAPAS_OPTIONS, AI_DIFICULDADE_OPTIONS, AI_APLICACOES_OPTIONS, AI_APIS_OPTIONS, AI_NAO_ESTRUTURADO_OPTIONS } from "./ai-calculator";

function getLabel(options: { value: string; label: string }[], value: string): string {
  return options.find((o) => o.value === value)?.label ?? value;
}

export function exportToCSV(inputs: RPAInputs, results: RPAResults) {
  const rows: string[][] = [
    ["PARÂMETRO", "VALOR"],
    [],
    ["=== INFORMAÇÕES BÁSICAS ===", ""],
    ["Cliente", inputs.cliente],
    ["Área / Departamento", inputs.area],
    ["Responsável", inputs.responsavel || ""],
    ["Nome da Automação", inputs.nomeAutomacao],
    ["Passo a Passo", inputs.passoAPasso],
    ["Sistemas Utilizados", inputs.sistemasUtilizados],
    [],
    ["=== VIABILIDADE ===", ""],
    ["Tipo de Decisão", getLabel(DECISAO_OPTIONS, inputs.decisaoRegras)],
    ["Resultado Decisão", results.resultado1],
    ["Entrada de Dados", getLabel(ENTRADA_DADOS_OPTIONS, inputs.entradaDados)],
    ["Resultado Entrada", results.resultado2],
    ["Estabilidade do Processo", getLabel(ESTABILIDADE_OPTIONS, inputs.mudancaProcesso)],
    ["Resultado Estabilidade Processo", String(results.resultado3)],
    ["Estabilidade dos Sistemas", getLabel(ESTABILIDADE_OPTIONS, inputs.mudancaSistema)],
    ["Resultado Estabilidade Sistemas", String(results.resultado4)],
    ["Viabilidade (N)", results.viabilidade],
    ["Resultado da Viabilidade (O)", results.resultadoViabilidade.toFixed(2)],
    ["CAPTCHA", inputs.captcha === "sim" ? "Sim" : "Não"],
    ["Recomendação CAPTCHA", results.recomendacaoCaptcha || "N/A"],
    [],
    ["=== MÉTRICAS ===", ""],
    ["Frequência", getLabel(FREQUENCIA_OPTIONS, inputs.frequencia)],
    ["Volume de Transações", String(inputs.volumeTransacoes)],
    ["Tempo Médio por Transação (min)", String(inputs.tempoMedioTransacao)],
    ["Quantidade de Colaboradores", String(inputs.qtdColaboradores)],
    ["Custo Total Mensal (R$)", inputs.custoTotalMensal.toFixed(2)],
    ["Carga Horária Diária", String(inputs.cargaHorariaDiaria)],
    ["Média de Dias Úteis", String(inputs.mediaDiasMes)],
    ["Média de Erros Humanos (%)", String(inputs.mediaErrosHumanos)],
    ["Horas Investidas (Z)", results.horasInvestidas.toFixed(2)],
    ["Custo Médio Envolvidos (AA)", results.custoMedioEnvolvidos.toFixed(2)],
    ["Correção Dias (AB)", results.correcaoDias.toFixed(3)],
    ["FTE Investido (AC)", results.fteInvestido.toFixed(4)],
    ["Custo da Transação (AD)", results.custoTransacao.toFixed(2)],
    ["Transações por FTE (AE)", results.transacoesPorFTE.toFixed(2)],
    ["Custo por FTE (AF)", results.custoPorFTE.toFixed(2)],
    ["Custo de Retrabalho (W)", results.custoRetrabalho.toFixed(2)],
    [],
    ["=== COMPLEXIDADE ===", ""],
    ["Picos do Processo", getLabel(PICOS_OPTIONS, inputs.picosProcesso)],
    ["Resultado Picos", String(results.resultado5)],
    ["Quantidade de Etapas", getLabel(ETAPAS_OPTIONS, inputs.qtdEtapas)],
    ["Resultado Etapas", String(results.resultado6)],
    ["Dificuldade das Decisões", getLabel(DIFICULDADE_OPTIONS, inputs.dificuldadeDecisoes)],
    ["Resultado Dificuldade", String(results.resultado7)],
    ["Casos Incompletos (%)", String(inputs.mediaCasosIncompletos)],
    ["Nº de Aplicações", getLabel(APLICACOES_OPTIONS, inputs.qtdAplicacoes)],
    ["Resultado Aplicações", String(results.resultado8)],
    ["Citrix / VDI", inputs.citrixVDI === "sim" ? "Sim" : "Não"],
    ["Multiplicador Citrix", String(results.resultado9)],
    ["Tipos de Ações", inputs.tiposAcoes.map((a) => getLabel(TIPOS_ACOES_OPTIONS, a)).join(", ")],
    ["% Dados Digitais", `${inputs.percentualDigital}%`],
    ["Dados Escaneados (OCR)", inputs.dadosEscaneados === "sim" ? "Sim" : "Não"],
    ["Multiplicador OCR", String(results.resultado10)],
    ["% Dados Estruturados", inputs.percentualEstruturado],
    ["Score Estruturados", String(results.resultado11)],
    [],
    ["=== ESTIMATIVA ===", ""],
    ["% Automação (AY)", (results.percentualAutomacao * 100).toFixed(2) + "%"],
    ["% Esforço (AZ)", (results.percentualEsforco * 100).toFixed(2) + "%"],
    ["Esforço (BA)", results.esforco],
    ["Base de Horas Dev (BB)", String(results.horasDevBase)],
    ["Documentação (BC)", String(inputs.documentacao)],
    ["Homologação (BD)", String(inputs.homologacao)],
    ["Operação Assistida (BE)", String(inputs.operacaoAssistida)],
    ["Acréscimo (BF)", String(inputs.acrescimoHoras)],
    ["Margem % (BG)", `${inputs.margemPercentual}%`],
    ["Horas de Margem (BL)", results.horasMargem.toFixed(2)],
    ["Proposta de Horas (BH)", String(typeof results.propostaHoras === "number" ? results.propostaHoras.toFixed(2) : results.propostaHoras)],
    ["% Sustentação (BI)", `${inputs.percentualSustentacao}%`],
    ["Horas Sustentação (BJ)", String(typeof results.horasSustentacao === "number" ? results.horasSustentacao : results.horasSustentacao)],
    ["Sustentação Diária (BK)", `${results.sustentacaoDiariaMin.toFixed(2)} min`],
    ["Retorno Mensal (BN)", `R$ ${results.beneficiosMensais.toFixed(2)}`],
    ["Retorno Anual (BO)", `R$ ${results.beneficiosAnuais.toFixed(2)}`],
    ["Custo Médio TCEC (BR)", `R$ ${inputs.custoMedioRPA.toFixed(2)}`],
    ["Payback Estimado (BS)", `${results.paybackEstimado.toFixed(2)} meses`],
    ["Comentários", inputs.comentarios],
  ];

  const csvContent = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(";")).join("\n");
  const BOM = "\uFEFF";
  const blob = new Blob([BOM + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const fileName = inputs.nomeAutomacao
    ? `DTA_${inputs.nomeAutomacao.replace(/\s+/g, "_")}.csv`
    : "DTA_RPA_Assessment.csv";
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

const AI_HEADERS = [
  "Link da Especificação Funcional",
  "Área / Departamento",
  "Responsável Pelo Levantamento - V.E.R.A",
  "Nome do Agente",
  "Padrão do ERP?",
  "Sistemas Utilizados",
  "Passo a Passo",
  "Nível de Raciocínio Necessário",
  "Entrada de Dados",
  "Estabilidade do Processo",
  "Estabilidade dos Sistemas",
  "Necessidade de autenticação avançada?",
  "Recomendação CAPTCHA",
  "Resultado Raciocínio",
  "Resultado Entrada de Dados",
  "Resultado Estab Processo",
  "Resultado Estab Sistemas",
  "Viabilidade",
  "Resultado da Viabilidade",
  "Frequência do Processo",
  "Volume de Transações",
  "Tempo Médio por Transação (min)",
  "Quantidade de Colaboradores",
  "Custo Total Mensal da Área (R$ > Com Fator K)",
  "Média de Erros Humanos (%)",
  "Carga Horária Diária",
  "Média de Dias Úteis no Mês",
  "Custo de Retrabalho",
  "Horas Investidas",
  "Custo Médio dos Envolvidos",
  "Correção Dias",
  "FTE Investido",
  "Custo da Transação",
  "Transações Por FTE",
  "Custo Por FTE",
  "Necessita Aprendizado Contínuo?",
  "Quantidade de Etapas",
  "Dificuldade das Decisões",
  "Casos Incompletos (%)",
  "Nº de Aplicações / Sistemas",
  "APIs e Serviços Externos Integrados",
  "% Dados de Entrada Digital",
  "Dados Escaneados (OCR)",
  "% de Dados Não Estruturados no Processo (tratáveis por LLM)",
  "Resultado Aprendizado Contínuo",
  "Resultado Etapas",
  "Resultado Dificuldade das Decisões",
  "Resultado Nº de Aplicações / Sistemas",
  "Resultado APIs / Integração",
  "Resultado Dados Escaneados",
  "Resultado % Dados Não Estruturados",
  "% de Automação",
  "% de Esforço",
  "Esforço",
  "Horas de Dev (Base em Esforço)",
  "Documentação (40H)",
  "Homologação (40H)",
  "Operação Assistida\n(40, 60, 80H)",
  "Acréscimo (Em Horas)",
  "Margem (Percentual %)",
  "Proposta de Horas P/ Automação",
  "% Convertido Para Sustentação",
  "Horas de Sustentação",
  "Horas de Margem",
  "Semanas mínimas de projeto",
  "Estimativa de benefícios mensais",
  "Estimativa de benefícios anuais",
  "E-mail Para Aprovação do Cliente (Automático)",
  "Comentários Adicionais",
  "Custo Médio - TCEC",
  "ROI Simples Estimado (Meses)",
];

function buildAIRow(inputs: AIInputs, results: AIResults): string[] {
  const lbl = (opts: { value: string; label: string }[], v: string) =>
    opts.find((o) => o.value === v)?.label ?? v;

  const propostaNum = typeof results.propostaHoras === "number" ? results.propostaHoras : null;
  const sustentacaoNum = typeof results.horasSustentacao === "number" ? results.horasSustentacao : null;
  const semanas = propostaNum !== null ? Math.ceil(propostaNum / 40) : "";

  return [
    inputs.linkEspecificacao,
    inputs.area,
    inputs.responsavel,
    inputs.nomeAgente,
    lbl(PADRAO_ERP_OPTIONS, inputs.padraoERP),
    inputs.sistemasUtilizados,
    inputs.passoAPasso,
    lbl(RACIOCINIO_OPTIONS, inputs.nivelRaciocinio),
    lbl(ENTRADA_DADOS_OPTIONS, inputs.entradaDados),
    lbl(ESTABILIDADE_OPTIONS, inputs.estabilidadeProcesso),
    lbl(ESTABILIDADE_OPTIONS, inputs.estabilidadeSistemas),
    inputs.autenticacaoAvancada === "sim" ? "Sim" : "Não",
    results.recomendacaoAutenticacao,
    String(results.resultadoRaciocinio),
    String(results.resultadoEntrada),
    String(results.resultadoEstabProcesso),
    String(results.resultadoEstabSistemas),
    results.viabilidade,
    results.resultadoViabilidade.toFixed(2),
    lbl(FREQUENCIA_OPTIONS, inputs.frequencia),
    String(inputs.volumeTransacoes),
    String(inputs.tempoMedioTransacao),
    String(inputs.qtdColaboradores),
    inputs.custoTotalMensal.toFixed(2),
    String(inputs.mediaErrosHumanos),
    String(inputs.cargaHorariaDiaria),
    String(inputs.mediaDiasMes),
    results.custoRetrabalho.toFixed(2),
    results.horasInvestidas.toFixed(2),
    results.custoMedioEnvolvidos.toFixed(2),
    results.correcaoDias.toFixed(4),
    results.fteInvestido.toFixed(4),
    results.custoTransacao.toFixed(2),
    results.transacoesPorFTE.toFixed(2),
    results.custoPorFTE.toFixed(2),
    lbl(AI_APRENDIZADO_OPTIONS, inputs.aprendizadoContinuo),
    lbl(AI_ETAPAS_OPTIONS, inputs.qtdEtapas),
    lbl(AI_DIFICULDADE_OPTIONS, inputs.dificuldadeDecisoes),
    String(inputs.mediaCasosIncompletos),
    lbl(AI_APLICACOES_OPTIONS, inputs.qtdAplicacoes),
    lbl(AI_APIS_OPTIONS, inputs.apisIntegrados),
    String(inputs.percentualDigital),
    lbl(ESCANEADOS_OPTIONS, inputs.dadosEscaneados),
    lbl(AI_NAO_ESTRUTURADO_OPTIONS, inputs.percentualNaoEstruturado),
    String(results.resultadoAprendizado),
    String(results.resultadoEtapas),
    String(results.resultadoDificuldade),
    String(results.resultadoAplicacoes),
    String(results.resultadoAPIs),
    String(results.resultadoEscaneados),
    String(results.resultadoNaoEstruturado),
    (results.percentualAutomacao * 100).toFixed(2) + "%",
    (results.percentualEsforco * 100).toFixed(2) + "%",
    results.esforco,
    String(results.horasDevBase),
    String(inputs.documentacao),
    String(inputs.homologacao),
    String(inputs.operacaoAssistida),
    String(inputs.acrescimoHoras),
    String(inputs.margemPercentual),
    propostaNum !== null ? propostaNum.toFixed(2) : String(results.propostaHoras),
    String(inputs.percentualSustentacao),
    sustentacaoNum !== null ? sustentacaoNum.toFixed(2) : String(results.horasSustentacao),
    results.horasMargem.toFixed(2),
    String(semanas),
    results.beneficiosMensais.toFixed(2),
    results.beneficiosAnuais.toFixed(2),
    "",
    inputs.comentarios,
    inputs.custoMedioRPA.toFixed(2),
    results.paybackEstimado.toFixed(2),
  ];
}

function downloadCSV(content: string, fileName: string) {
  const BOM = "\uFEFF";
  const blob = new Blob([BOM + content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportAIToCSV(inputs: AIInputs, results: AIResults) {
  const escape = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
  const content = [
    AI_HEADERS.map(escape).join(";"),
    buildAIRow(inputs, results).map(escape).join(";"),
  ].join("\n");

  const fileName = inputs.nomeAgente
    ? `DTA_AI_${inputs.nomeAgente.replace(/\s+/g, "_")}.csv`
    : "DTA_AI_Assessment.csv";

  downloadCSV(content, fileName);
}

export function exportAIBatchToCSV(
  items: { inputs: AIInputs; results: AIResults }[],
  fileName: string
) {
  const escape = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
  const rows = [
    AI_HEADERS.map(escape).join(";"),
    ...items.map(({ inputs, results }) => buildAIRow(inputs, results).map(escape).join(";")),
  ];
  downloadCSV(rows.join("\n"), fileName);
}
