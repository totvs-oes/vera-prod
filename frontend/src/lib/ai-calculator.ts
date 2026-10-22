// ==================== AI (LYNN) CALCULATOR ====================

import {
  ENTRADA_DADOS_OPTIONS,
  ESTABILIDADE_OPTIONS,
  CAPTCHA_OPTIONS,
  FREQUENCIA_OPTIONS,
  ESCANEADOS_OPTIONS,
  AREA_OPTIONS,
} from "./rpa-calculator";

// Re-export shared options
export { ENTRADA_DADOS_OPTIONS, ESTABILIDADE_OPTIONS, CAPTCHA_OPTIONS, FREQUENCIA_OPTIONS, ESCANEADOS_OPTIONS, AREA_OPTIONS };

// ==================== TYPES ====================

export interface AIInputs {
  // Basic Info
  clienteId: string | null;
  cliente: string;
  area: string;
  responsavel: string;
  nomeAgente: string;
  sistemasUtilizados: string;
  clienteJaPossuiApis: string;
  passoAPasso: string;
  padraoERP: string;

  // Viability
  linkEspecificacao: string;
  nivelRaciocinio: string;
  entradaDados: string;
  estabilidadeProcesso: string;
  estabilidadeSistemas: string;
  autenticacaoAvancada: string;

  // Metrics
  frequencia: string;
  volumeTransacoes: number;
  tempoMedioTransacao: number;
  qtdColaboradores: number;
  custoTotalMensal: number;
  mediaErrosHumanos: number;
  cargaHorariaDiaria: number;
  mediaDiasMes: number;

  // Complexity
  aprendizadoContinuo: string;
  qtdEtapas: string;
  dificuldadeDecisoes: string;
  mediaCasosIncompletos: number;
  qtdAplicacoes: string;
  apisIntegrados: string;
  percentualDigital: number;
  dadosEscaneados: string;
  percentualNaoEstruturado: string;

  // Estimate
  documentacao: number;
  homologacao: number;
  operacaoAssistida: number;
  acrescimoHoras: number;
  margemPercentual: number;
  percentualSustentacao: number;
  custoMedioRPA: number;
  custoImplantacao: number;
  comentarios: string;

  // Análise Técnica (parecer técnico salvo junto da estimativa).
  // Opcional porque construtores parciais de AIInputs (ex.: BusinessCaseContext) não a informam;
  // DEFAULT_AI_INPUTS e o carregamento de estimativas salvas sempre preenchem.
  analiseTecnica?: AnaliseTecnica;
}

// ==================== ANÁLISE TÉCNICA ====================

export type Nota = 2 | 5 | 8;

export interface ScorecardItem {
  nota: Nota | null;
  justificativa: string;
}

export interface AnaliseTecnica {
  veredito: string;
  justificativa: string;
  sugestaoPoC: string;
  escopo: string;
  premissas: string;
  restricoes: string;
  dinamicaExecucao: string;
  analisePassoAPasso: string;
  scorecard: ScorecardItem[];
  impedimentos: string;
  riscos: string;
}

export const VEREDITO_OPTIONS = [
  { value: "viavel", label: "Viável" },
  { value: "viavel_ressalvas", label: "Viável com ressalvas" },
  { value: "inviavel_temporario", label: "Inviável temporariamente" },
  { value: "inviavel", label: "Inviável" },
];

// Rótulos fixos das 5 linhas do scorecard (ordem define o índice no array)
export const SCORECARD_CRITERIOS = [
  "Escopo e Requisitos",
  "Tecnologia e Execução",
  "Dependências e Integrações",
  "Requisitos Não Funcionais",
  "Arquitetura de Dados",
];

export const NOTA_OPTIONS: Nota[] = [2, 5, 8];

export const blankAnaliseTecnica = (): AnaliseTecnica => ({
  veredito: "",
  justificativa: "",
  sugestaoPoC: "",
  escopo: "",
  premissas: "",
  restricoes: "",
  dinamicaExecucao: "",
  analisePassoAPasso: "",
  scorecard: SCORECARD_CRITERIOS.map(() => ({ nota: null, justificativa: "" })),
  impedimentos: "",
  riscos: "",
});

// Faixas de senioridade por total de pontos (Score). Mín. com os 5 preenchidos = 10; máx. = 40.
const SENIORIDADE_FAIXAS: { min: number; max: number; label: string }[] = [
  { min: 10, max: 14, label: "Júnior" },
  { min: 15, max: 21, label: "Pleno" },
  { min: 22, max: 27, label: "Pleno com apoio de Sênior" },
  { min: 28, max: 34, label: "Sênior" },
  { min: 35, max: 40, label: "Sênior com especialista" },
];

export interface AnaliseTecnicaDerived {
  score: number;
  esforcoHoras: number;
  senioridade: string;
  completo: boolean;
}

export function deriveAnaliseTecnica(a: AnaliseTecnica | undefined): AnaliseTecnicaDerived {
  const itens = a?.scorecard ?? [];
  const score = itens.reduce((sum, i) => sum + (i?.nota ?? 0), 0);
  const completo = itens.length === SCORECARD_CRITERIOS.length && itens.every((i) => i?.nota != null);
  const senioridade = completo
    ? SENIORIDADE_FAIXAS.find((f) => score >= f.min && score <= f.max)?.label ?? "—"
    : "—";
  return { score, esforcoHoras: score * 8, senioridade, completo };
}

export interface AIResults {
  resultadoRaciocinio: number | string;
  resultadoEntrada: number | string;
  resultadoEstabProcesso: number | string;
  resultadoEstabSistemas: number | string;
  viabilidade: string;
  resultadoViabilidade: number;
  recomendacaoAutenticacao: string;

  // Metrics
  custoRetrabalho: number;
  horasInvestidas: number;
  custoMedioEnvolvidos: number;
  correcaoDias: number;
  fteInvestido: number;
  custoTransacao: number;
  transacoesPorFTE: number;
  custoPorFTE: number;

  // Complexity scores
  resultadoAprendizado: number | string;
  resultadoEtapas: number | string;
  resultadoDificuldade: number | string;
  resultadoAplicacoes: number | string;
  resultadoAPIs: number | string;
  resultadoEscaneados: number | string;
  resultadoNaoEstruturado: number | string;

  // Estimate
  percentualAutomacao: number;
  percentualEsforco: number;
  esforco: string;
  horasDevBase: number;
  propostaHoras: number | string;
  horasSustentacao: number | string;
  sustentacaoDiariaMin: number;
  horasMargem: number;
  beneficiosMensais: number;
  beneficiosAnuais: number;
  paybackEstimado: number;
}

// ==================== OPTIONS ====================

export const PADRAO_ERP_OPTIONS = [
  { value: "padrao", label: "Padrão do ERP" },
  { value: "customizado", label: "Customizado" },
];

export const RACIOCINIO_OPTIONS = [
  { value: "linear", label: "Linear (RPA-like): Fluxo determinístico; sem IA avançada", peso: 0 },
  { value: "decisorio", label: "Decisório (if-then): Regras condicionais simples", peso: 0.25 },
  { value: "autonomo", label: "Autônomo (multi-step): Reasoning complexo; testes extensos", peso: 0.75 },
  { value: "adaptativo", label: "Adaptativo (contextual): Planejamento dinâmico; governança alta", peso: 1 },
];

export const AI_APRENDIZADO_OPTIONS = [
  { value: "nao", label: "Não - Processo estático", peso: 0 },
  { value: "feedback", label: "Sim - Feedback periódico", peso: 0.5 },
  { value: "flywheel", label: "Sim - Flywheel automatizado", peso: 1 },
];

export const AI_ETAPAS_OPTIONS = [
  { value: "1_50", label: "1 - 50", peso: 0.1 },
  { value: "51_100", label: "51 - 100", peso: 0.2 },
  { value: "101_200", label: "101 - 200", peso: 0.4 },
  { value: "201_300", label: "201 - 300", peso: 0.7 },
  { value: "301_mais", label: "> 301 etapas", peso: 1 },
];

export const AI_DIFICULDADE_OPTIONS = [
  { value: "linear", label: "O processo é linear — não há decisões a serem tomadas", peso: 0 },
  { value: "simples", label: "O processo envolve decisões simples (do tipo sim/não)", peso: 0.1 },
  { value: "complexas", label: "O processo envolve decisões complexas", peso: 0.3 },
];

export const AI_APLICACOES_OPTIONS = [
  { value: "1", label: "1 Aplicação", peso: 0.1 },
  { value: "2_3", label: "2-3 Aplicações", peso: 0.3 },
  { value: "4_5", label: "4-5 Aplicações", peso: 0.7 },
  { value: "mais_5", label: "> 5 Aplicações", peso: 1 },
];

export const AI_APIS_OPTIONS = [
  { value: "0_2", label: "0 - 2 - Baixa integração", peso: 0.05 },
  { value: "3_5", label: "3 - 5 - Integrações básicas", peso: 0.25 },
  { value: "6_10", label: "6 - 10 - Orquestração moderada", peso: 0.5 },
  { value: "11_20", label: "11 - 20 - Testes extensos", peso: 0.75 },
  { value: "mais_20", label: ">20 - Risco elevado", peso: 1 },
];

export const AI_NAO_ESTRUTURADO_OPTIONS = [
  { value: "0_10", label: "0-10% - Dados majoritariamente estruturados", peso: 0 },
  { value: "11_30", label: "11-30% - Parsing básico", peso: 0.25 },
  { value: "31_50", label: "31-50% - Integração média", peso: 0.5 },
  { value: "51_80", label: "51-80% - Alta dependência LLM", peso: 0.75 },
  { value: "mais_80", label: ">80% - Complexidade máxima", peso: 1 },
];

// ==================== MAPPINGS ====================

const RACIOCINIO_PESO: Record<string, number> = Object.fromEntries(
  RACIOCINIO_OPTIONS.map((o) => [o.value, o.peso])
);

const ENTRADA_RESULTADO: Record<string, string> = {
  nao_digital_nao_estruturado: "Baixa viabilidade",
  nao_digital_estruturado: "Primeiro digitalize",
  digital_nao_estruturado: "Viável",
  digital_estruturado: "Viável",
};

const ENTRADA_NUMERIC: Record<string, number> = {
  nao_digital_nao_estruturado: 1,
  nao_digital_estruturado: 0.5,
  digital_nao_estruturado: 0,
  digital_estruturado: 0,
};

const ESTABILIDADE_SCORE: Record<string, number | string> = {
  nenhuma: 0,
  muito_pequena: 0.2,
  alguma: 0.4,
  moderada: 0.8,
  significativa: "Aguardar alterações",
};

const CORRECAO_DIAS: Record<string, number> = {
  diario: 1.0,
  semanal: 0.2,
  quinzenal: 0.1,
  mensal: 0.05,
  quadrimestral: 0.02,
  anualmente: 0.004,
};

function getFteDivisor(freq: string, mediaDias: number): number {
  switch (freq) {
    case "diario": return 1;
    case "semanal": return 5;
    case "quinzenal": return 10;
    case "mensal": return mediaDias;
    case "quadrimestral": return mediaDias * 4;
    case "anualmente": return mediaDias * 12;
    default: return mediaDias;
  }
}

function getPeso<T extends { value: string; peso: number }>(options: T[], value: string): number | undefined {
  const found = options.find((o) => o.value === value);
  return found?.peso;
}

// ==================== CALCULATION ====================

export function calculateAI(inputs: AIInputs): AIResults {
  // === VIABILITY ===
  const raciocinioScore = RACIOCINIO_PESO[inputs.nivelRaciocinio];
  const resultadoRaciocinio = raciocinioScore !== undefined ? raciocinioScore : "";

  const entradaResult = ENTRADA_RESULTADO[inputs.entradaDados] ?? "";
  const entradaNumeric = ENTRADA_NUMERIC[inputs.entradaDados];
  const resultadoEntrada = entradaNumeric !== undefined ? entradaNumeric : "";

  const estabProcScore = ESTABILIDADE_SCORE[inputs.estabilidadeProcesso];
  const resultadoEstabProcesso = estabProcScore !== undefined ? estabProcScore : "";

  const estabSistScore = ESTABILIDADE_SCORE[inputs.estabilidadeSistemas];
  const resultadoEstabSistemas = estabSistScore !== undefined ? estabSistScore : "";

  // Viability (R)
  let viabilidade = "";
  const allFilled = inputs.nivelRaciocinio && inputs.entradaDados && inputs.estabilidadeProcesso && inputs.estabilidadeSistemas;
  if (allFilled) {
    if (entradaResult === "Baixa viabilidade") {
      viabilidade = "Baixa viabilidade";
    } else if (entradaResult === "Primeiro digitalize") {
      viabilidade = "Primeiro digitalize";
    } else if (resultadoEstabProcesso === "Aguardar alterações" || resultadoEstabSistemas === "Aguardar alterações") {
      viabilidade = "Aguardar alterações";
    } else {
      viabilidade = "Viável";
    }
  }

  // Resultado da Viabilidade
  let resultadoViabilidade = 0;
  if (viabilidade === "Viável") {
    const P = typeof resultadoEstabProcesso === "number" ? resultadoEstabProcesso : 0;
    const Q = typeof resultadoEstabSistemas === "number" ? resultadoEstabSistemas : 0;
    const N = typeof resultadoRaciocinio === "number" ? resultadoRaciocinio : 0;
    resultadoViabilidade = 0.4 * P + 0.4 * Q + 0.2 * N;
  }

  // Autenticação avançada
  const recomendacaoAutenticacao =
    inputs.autenticacaoAvancada === "sim"
      ? "Comunicar cliente sobre a premissa de contratação do 'Anti-Captcha', caso contrário, a automação não será possível"
      : "";

  // === METRICS ===
  const horasInvestidas = (inputs.tempoMedioTransacao * inputs.volumeTransacoes) / 60;
  const custoMedioEnvolvidos = inputs.qtdColaboradores > 0 ? inputs.custoTotalMensal / inputs.qtdColaboradores : 0;
  const correcaoDias = CORRECAO_DIAS[inputs.frequencia] ?? 1;
  const fteDivisor = getFteDivisor(inputs.frequencia, inputs.mediaDiasMes);
  const fteDenominator = inputs.cargaHorariaDiaria * fteDivisor;
  const fteInvestido = fteDenominator > 0 ? horasInvestidas / fteDenominator : 0;
  // AD: Custo da Transação = (Custo Total Mensal * FTE Investido) / Volume de Transações
  const custoTransacao = inputs.volumeTransacoes > 0 ? (inputs.custoTotalMensal * fteInvestido) / inputs.volumeTransacoes : 0;
  const transacoesPorFTE = inputs.qtdColaboradores > 0 ? inputs.volumeTransacoes / inputs.qtdColaboradores : 0;
  const custoPorFTE = custoMedioEnvolvidos;
  const custoRetrabalho = (inputs.mediaErrosHumanos / 100) * inputs.volumeTransacoes * custoTransacao;

  // === COMPLEXITY SCORES ===
  const aprendizadoPeso = getPeso(AI_APRENDIZADO_OPTIONS, inputs.aprendizadoContinuo);
  const resultadoAprendizado = aprendizadoPeso !== undefined ? aprendizadoPeso : "";

  const etapasPeso = getPeso(AI_ETAPAS_OPTIONS, inputs.qtdEtapas);
  const resultadoEtapas = etapasPeso !== undefined ? etapasPeso : "";

  const dificuldadePeso = getPeso(AI_DIFICULDADE_OPTIONS, inputs.dificuldadeDecisoes);
  const resultadoDificuldade = dificuldadePeso !== undefined ? dificuldadePeso : "";

  const aplicacoesPeso = getPeso(AI_APLICACOES_OPTIONS, inputs.qtdAplicacoes);
  const resultadoAplicacoes = aplicacoesPeso !== undefined ? aplicacoesPeso : "";

  const apisPeso = getPeso(AI_APIS_OPTIONS, inputs.apisIntegrados);
  const resultadoAPIs = apisPeso !== undefined ? apisPeso : "";

  const escaneadosPeso = inputs.dadosEscaneados === "sim" ? 1.5 : inputs.dadosEscaneados === "nao" ? 1 : "";
  const resultadoEscaneados = escaneadosPeso;

  const naoEstruturadoPeso = getPeso(AI_NAO_ESTRUTURADO_OPTIONS, inputs.percentualNaoEstruturado);
  const resultadoNaoEstruturado = naoEstruturadoPeso !== undefined ? naoEstruturadoPeso : "";

  // === AUTOMATION & EFFORT ===
  // % Automação = AP * (1 - AM - 50%*AY - 10%*AU)
  const AP = inputs.percentualDigital / 100;
  const AM = inputs.mediaCasosIncompletos / 100;
  const AY_val = typeof resultadoNaoEstruturado === "number" ? resultadoNaoEstruturado : 0;
  const AU_val = typeof resultadoDificuldade === "number" ? resultadoDificuldade : 0;
  const rawAutomacao = AP * (1 - AM - 0.5 * AY_val - 0.1 * AU_val);
  const percentualAutomacao = Math.max(0, rawAutomacao);

  // % Esforço = (AW*(7/28)) + (AV*(6/28)) + (AY*(5/28)) + (AU*(4/28)) + (AX*(3/28)) + (AT*(2/28)) + (AS*(1/28))
  const AW_val = typeof resultadoAPIs === "number" ? resultadoAPIs : 0;
  const AV_val = typeof resultadoAplicacoes === "number" ? resultadoAplicacoes : 0;
  const AT_val = typeof resultadoEtapas === "number" ? resultadoEtapas : 0;
  const AX_val = typeof resultadoEscaneados === "number" ? resultadoEscaneados : 0;
  const AS_val = typeof resultadoAprendizado === "number" ? resultadoAprendizado : 0;

  const rawEsforco =
    (AW_val * (7 / 28)) +
    (AV_val * (6 / 28)) +
    (AY_val * (5 / 28)) +
    (AU_val * (4 / 28)) +
    (AX_val * (3 / 28)) +
    (AT_val * (2 / 28)) +
    (AS_val * (1 / 28));
  const percentualEsforco = Math.min(rawEsforco, 1);

  let esforco: string;
  if (percentualEsforco <= 0.2999) esforco = "Baixo Esforço";
  else if (percentualEsforco <= 0.5999) esforco = "Médio Esforço";
  else esforco = "Alto Esforço";

  let horasDevBase: number;
  if (esforco === "Baixo Esforço") horasDevBase = 100;
  else if (esforco === "Médio Esforço") horasDevBase = 143;
  else horasDevBase = 186;

  const BG = inputs.margemPercentual / 100;
  const horasMargem = (horasDevBase + inputs.documentacao + inputs.homologacao + inputs.acrescimoHoras) * BG;

  let propostaHoras: number | string;
  if (viabilidade === "Baixa viabilidade") {
    propostaHoras = "Baixa viabilidade";
  } else {
    const subtotal = horasDevBase + inputs.documentacao + inputs.homologacao + inputs.operacaoAssistida + inputs.acrescimoHoras;
    propostaHoras = subtotal * (1 + BG);
  }

  let horasSustentacao: number | string;
  let sustentacaoDiariaMin = 0;
  if (typeof propostaHoras === "string") {
    horasSustentacao = "";
  } else {
    const BI = inputs.percentualSustentacao / 100;
    horasSustentacao = Math.ceil((propostaHoras - inputs.operacaoAssistida) * BI - BG);
    if (horasSustentacao < 0) horasSustentacao = 0;
    sustentacaoDiariaMin = typeof horasSustentacao === "number" ? (horasSustentacao / 21) * 60 : 0;
  }

  const beneficiosMensais = (custoMedioEnvolvidos * percentualAutomacao * fteInvestido) + custoRetrabalho;
  const beneficiosAnuais = beneficiosMensais * 12;

  // Payback Estimado = (Recorrente Anual / Retorno Anual) * 12
  let paybackEstimado = 0;
  if (beneficiosAnuais > 0) {
    paybackEstimado = (inputs.custoMedioRPA * 12 / beneficiosAnuais) * 12;
  }

  return {
    resultadoRaciocinio,
    resultadoEntrada,
    resultadoEstabProcesso,
    resultadoEstabSistemas,
    viabilidade,
    resultadoViabilidade,
    recomendacaoAutenticacao,
    custoRetrabalho,
    horasInvestidas,
    custoMedioEnvolvidos,
    correcaoDias,
    fteInvestido,
    custoTransacao,
    transacoesPorFTE,
    custoPorFTE,
    resultadoAprendizado,
    resultadoEtapas,
    resultadoDificuldade,
    resultadoAplicacoes,
    resultadoAPIs,
    resultadoEscaneados,
    resultadoNaoEstruturado,
    percentualAutomacao,
    percentualEsforco,
    esforco,
    horasDevBase,
    propostaHoras,
    horasSustentacao,
    sustentacaoDiariaMin,
    horasMargem,
    beneficiosMensais,
    beneficiosAnuais,
    paybackEstimado,
  };
}

export const DEFAULT_AI_INPUTS: AIInputs = {
  clienteId: null,
  cliente: "",
  area: "",
  responsavel: "",
  nomeAgente: "",
  sistemasUtilizados: "",
  clienteJaPossuiApis: "",
  passoAPasso: "",
  padraoERP: "",
  linkEspecificacao: "",
  nivelRaciocinio: "",
  entradaDados: "",
  estabilidadeProcesso: "",
  estabilidadeSistemas: "",
  autenticacaoAvancada: "",
  frequencia: "",
  volumeTransacoes: 0,
  tempoMedioTransacao: 0,
  qtdColaboradores: 0,
  custoTotalMensal: 0,
  mediaErrosHumanos: 0,
  cargaHorariaDiaria: 0,
  mediaDiasMes: 0,
  aprendizadoContinuo: "",
  qtdEtapas: "",
  dificuldadeDecisoes: "",
  mediaCasosIncompletos: 0,
  qtdAplicacoes: "",
  apisIntegrados: "",
  percentualDigital: 0,
  dadosEscaneados: "",
  percentualNaoEstruturado: "",
  documentacao: 0,
  homologacao: 0,
  operacaoAssistida: 0,
  acrescimoHoras: 0,
  margemPercentual: 15,
  percentualSustentacao: 5,
  custoMedioRPA: 0,
  custoImplantacao: 0,
  comentarios: "",
  analiseTecnica: blankAnaliseTecnica(),
};
