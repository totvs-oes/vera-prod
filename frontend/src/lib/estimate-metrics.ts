import { calculateRPA } from "./rpa-calculator";
import { calculateAI } from "./ai-calculator";

// Converte uma linha crua de `estimates` nos inputs esperados pelas calculadoras.
// Mesma lógica usada em ClientAnalysis.tsx ("Painel Executivo").
export function dbRowToInputs(row: any): any {
  const isAI = row.type === "ai";
  const base = {
    cliente: row.cliente ?? "", area: row.area ?? "", responsavel: row.responsavel ?? "",
    sistemasUtilizados: row.sistemas_utilizados ?? "", passoAPasso: row.passo_a_passo ?? "",
    linkEspecificacao: row.link_especificacao ?? "", entradaDados: row.entrada_dados ?? "",
    frequencia: row.frequencia ?? "",
    volumeTransacoes: Number(row.volume_transacoes ?? 0),
    tempoMedioTransacao: Number(row.tempo_medio_transacao ?? 0),
    qtdColaboradores: Number(row.qtd_colaboradores ?? 0),
    custoTotalMensal: Number(row.custo_total_mensal ?? 0),
    cargaHorariaDiaria: Number(row.carga_horaria_diaria ?? 0),
    mediaDiasMes: Number(row.media_dias_mes ?? 0),
    mediaErrosHumanos: Number(row.media_erros_humanos ?? 0),
    qtdEtapas: row.qtd_etapas ?? "", dificuldadeDecisoes: row.dificuldade_decisoes ?? "",
    mediaCasosIncompletos: Number(row.media_casos_incompletos ?? 0),
    qtdAplicacoes: row.qtd_aplicacoes ?? "",
    percentualDigital: Number(row.percentual_digital ?? 0),
    dadosEscaneados: row.dados_escaneados ?? "",
    documentacao: Number(row.documentacao ?? 0), homologacao: Number(row.homologacao ?? 0),
    operacaoAssistida: Number(row.operacao_assistida ?? 0), acrescimoHoras: Number(row.acrescimo_horas ?? 0),
    margemPercentual: Number(row.margem_percentual ?? 15),
    percentualSustentacao: Number(row.percentual_sustentacao ?? 5),
    custoMedioRPA: Number(row.custo_medio_rpa ?? 0), custoImplantacao: Number(row.custo_implantacao ?? 0), comentarios: row.comentarios ?? "",
    margemRecorrente: Number(row.margem_recorrente ?? 0),
  };
  if (isAI) {
    return {
      ...base, nomeAgente: row.nome ?? "", padraoERP: row.padrao_erp ?? "",
      nivelRaciocinio: row.nivel_raciocinio ?? "", estabilidadeProcesso: row.estabilidade_processo ?? "",
      estabilidadeSistemas: row.estabilidade_sistemas ?? "", autenticacaoAvancada: row.autenticacao_avancada ?? "",
      aprendizadoContinuo: row.aprendizado_continuo ?? "", apisIntegrados: row.apis_integrados ?? "",
      percentualNaoEstruturado: row.percentual_nao_estruturado ?? "",
    };
  }
  return {
    ...base, nomeAutomacao: row.nome ?? "", decisaoRegras: row.decisao_regras ?? "",
    mudancaProcesso: row.mudanca_processo ?? "", mudancaSistema: row.mudanca_sistema ?? "",
    captcha: row.captcha ?? "", picosProcesso: row.picos_processo ?? "",
    citrixVDI: row.citrix_vdi ?? "", tiposAcoes: row.tipos_acoes ?? [],
    percentualEstruturado: row.percentual_estruturado ?? "",
  };
}

// Valor recorrente de UMA estimativa — soma direta do campo salvo, sem
// aplicar margem e sem passar pela calculadora.
export function estimateRecorrenteComMargem(row: any): number {
  return Number(row.custo_medio_rpa ?? 0);
}

export interface EnrichedEstimate {
  recorrenteComMargem: number;
  investimentoAnual: number;
  roi: number;
  payback: number;
  fteAsIs: number;
  fteToBe: number;
  retornoAnual: number;
  propostaHoras: number | string;
  horasSustentacao: number | string;
  custoRetrabalho: number;
}

// Núcleo do cálculo por linha: recebe os inputs camelCase (mesma shape que dbRowToInputs
// produz e que os formulários da calculadora usam) + o tipo, e devolve as métricas derivadas.
// Serve tanto pro enriquecimento a partir do banco (enrichEstimateRow) quanto pra congelar o
// snapshot no salvamento (camada de API) — uma fonte única das fórmulas, sem divergência.
export function enrichFromInputs(inputs: any, type: string): EnrichedEstimate {
  const custoMedio = Number(inputs.custoMedioRPA) || 0;
  const margemRec = Number(inputs.margemRecorrente) || 0;
  const recorrenteComMargem = custoMedio * (1 + margemRec / 100);
  const modifiedInputs = { ...inputs, custoMedioRPA: recorrenteComMargem };
  const results = type === "ai" ? calculateAI(modifiedInputs) : calculateRPA(modifiedInputs);
  const investimentoAnual = recorrenteComMargem * 12;
  const roi = investimentoAnual > 0
    ? ((results.beneficiosAnuais - investimentoAnual) / investimentoAnual) * 100
    : 0;
  const fteToBe = results.fteInvestido * (1 - results.percentualAutomacao);
  return {
    recorrenteComMargem,
    investimentoAnual,
    roi,
    payback: results.paybackEstimado,
    fteAsIs: results.fteInvestido,
    fteToBe,
    retornoAnual: results.beneficiosAnuais,
    propostaHoras: results.propostaHoras,
    horasSustentacao: results.horasSustentacao,
    custoRetrabalho: results.custoRetrabalho,
  };
}

// Reproduz o cálculo por linha feito em ClientAnalysis.tsx (sem os overrides de
// edição manual, que só existem naquela tela), usando os valores default salvos.
export function enrichEstimateRow(row: any): EnrichedEstimate {
  return enrichFromInputs(dbRowToInputs(row), row.type);
}

export interface ClientEstimateAggregate {
  recorrenteComMargemSum: number;
  roiAvg: number;
  retornoAnualSum: number;
  paybackAvg: number;
  fteAsIsSum: number;
  fteToBeSum: number;
  count: number;
  cliente: string;
}

// Agrega todas as estimativas de UM cliente, no mesmo formato do bloco `agg`
// de ClientAnalysis.tsx (ROI blended sobre o investimento total do cliente).
export function aggregateClientEstimates(rows: any[]): ClientEstimateAggregate {
  // recorrente_com_margem exibido nos indicadores 03/04/05: soma direta do campo salvo.
  const recorrenteComMargemSum = rows.reduce((s, row) => s + estimateRecorrenteComMargem(row), 0);

  const items = rows.map(enrichEstimateRow);
  const totalInvestment = items.reduce((s, e) => s + e.investimentoAnual, 0);
  const retornoAnualSum = items.reduce((s, e) => s + e.retornoAnual, 0);
  const roiAvg = totalInvestment > 0 && retornoAnualSum > 0
    ? ((retornoAnualSum - totalInvestment) / totalInvestment) * 100
    : 0;
  const paybackAvg = items.length > 0
    ? items.reduce((s, e) => s + e.payback, 0) / items.length
    : 0;
  const fteAsIsSum = items.reduce((s, e) => s + e.fteAsIs, 0);
  const fteToBeSum = items.reduce((s, e) => s + e.fteToBe, 0);

  return { recorrenteComMargemSum, roiAvg, retornoAnualSum, paybackAvg, fteAsIsSum, fteToBeSum, count: items.length, cliente: rows[0]?.cliente };
}
