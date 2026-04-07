import { RPAInputs, RPAResults, FREQUENCIA_OPTIONS, DECISAO_OPTIONS, ENTRADA_DADOS_OPTIONS, ESTABILIDADE_OPTIONS, PICOS_OPTIONS, ETAPAS_OPTIONS, DIFICULDADE_OPTIONS, APLICACOES_OPTIONS, TIPOS_ACOES_OPTIONS } from "./rpa-calculator";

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
