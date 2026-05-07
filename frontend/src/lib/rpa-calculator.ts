// ==================== TYPES ====================

export interface RPAInputs {
  // Basic Info
  clienteId: string | null;
  cliente: string;
  area: string;
  responsavel: string;
  nomeAutomacao: string;
  passoAPasso: string;
  sistemasUtilizados: string;
  clienteJaPossuiApis: string;

  // Viability
  linkEspecificacao: string;
  decisaoRegras: string;
  entradaDados: string;
  mudancaProcesso: string;
  mudancaSistema: string;
  captcha: string;

  // Metrics
  frequencia: string;
  volumeTransacoes: number;
  tempoMedioTransacao: number;
  qtdColaboradores: number;
  custoTotalMensal: number;
  cargaHorariaDiaria: number;
  mediaDiasMes: number;

  // Complexity
  mediaErrosHumanos: number;
  picosProcesso: string;
  qtdEtapas: string;
  dificuldadeDecisoes: string;
  mediaCasosIncompletos: number;
  qtdAplicacoes: string;
  citrixVDI: string;
  tiposAcoes: string[];
  percentualDigital: number;
  dadosEscaneados: string;
  percentualEstruturado: string;

  // Estimate adjustments
  documentacao: number;
  homologacao: number;
  operacaoAssistida: number;
  acrescimoHoras: number;
  margemPercentual: number;
  percentualSustentacao: number;
  custoMedioRPA: number;
  custoImplantacao: number;
  comentarios: string;
}

export interface RPAResults {
  resultado1: string;
  resultado2: string;
  resultado3: number | string;
  resultado4: number | string;
  viabilidade: string;
  resultadoViabilidade: number;
  recomendacaoCaptcha: string;

  horasInvestidas: number;
  custoMedioEnvolvidos: number;
  correcaoDias: number;
  fteInvestido: number;
  custoTransacao: number;
  transacoesPorFTE: number;
  custoPorFTE: number;
  custoRetrabalho: number;

  resultado5: number | string;
  resultado6: number;
  resultado7: number;
  resultado8: number;
  resultado9: number;
  resultado10: number;
  resultado11: number;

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

export const DECISAO_OPTIONS = [
  { value: "exclusivamente_regras", label: "Exclusivamente baseado em regras" },
  { value: "principalmente_regras", label: "Principalmente baseado em regras" },
  { value: "alguma_subjetividade", label: "Algum nível de subjetividade envolvido" },
  { value: "principalmente_subjetivo", label: "Principalmente subjetivo" },
  { value: "exclusivamente_subjetivo", label: "Exclusivamente subjetivo" },
];

export const ENTRADA_DADOS_OPTIONS = [
  { value: "nao_digital_nao_estruturado", label: "Não digital e não estruturado" },
  { value: "nao_digital_estruturado", label: "Não digital e estruturado" },
  { value: "digital_nao_estruturado", label: "Digital e não estruturado" },
  { value: "digital_estruturado", label: "Digital e estruturado" },
];

export const ESTABILIDADE_OPTIONS = [
  { value: "nenhuma", label: "Nenhuma mudança esperada" },
  { value: "muito_pequena", label: "Mudança muito pequena" },
  { value: "alguma", label: "Alguma mudança" },
  { value: "moderada", label: "Mudança moderada" },
  { value: "significativa", label: "Mudança significativa" },
];

export const CAPTCHA_OPTIONS = [
  { value: "sim", label: "Sim" },
  { value: "nao", label: "Não" },
];

export const FREQUENCIA_OPTIONS = [
  { value: "diario", label: "Diário", fator: 260 },
  { value: "semanal", label: "Semanal", fator: 52 },
  { value: "quinzenal", label: "Quinzenal", fator: 26 },
  { value: "mensal", label: "Mensal", fator: 12 },
  { value: "quadrimestral", label: "Quadrimestral", fator: 4 },
  { value: "anualmente", label: "Anualmente", fator: 1 },
];

export const PICOS_OPTIONS = [
  { value: "regular", label: "Regular (fechamento do mês), aumentando capacidade >20%" },
  { value: "raro_previsivel", label: "Evento raro, mas previsível (férias/fechamento anual)" },
  { value: "raro_imprevisivel", label: "Evento raro, difícil de prever, de curta duração" },
  { value: "sem_picos", label: "O processo não possui picos" },
];

export const ETAPAS_OPTIONS = [
  { value: "1_50", label: "1 - 50 etapas" },
  { value: "51_100", label: "51 - 100 etapas" },
  { value: "101_200", label: "101 - 200 etapas" },
  { value: "201_300", label: "201 - 300 etapas" },
  { value: "301_mais", label: "> 301 etapas" },
];

export const DIFICULDADE_OPTIONS = [
  { value: "linear", label: "Não há decisões a serem tomadas" },
  { value: "simples", label: "Envolve decisões simples (sim/não)" },
  { value: "complexas", label: "Envolve decisões complexas" },
];

export const APLICACOES_OPTIONS = [
  { value: "1", label: "1 Aplicação" },
  { value: "2_3", label: "2-3 Aplicações" },
  { value: "4_5", label: "4-5 Aplicações" },
  { value: "mais_5", label: "> 5 Aplicações" },
];

export const CITRIX_OPTIONS = [
  { value: "sim", label: "Sim" },
  { value: "nao", label: "Não" },
];

export const ESCANEADOS_OPTIONS = [
  { value: "sim", label: "Sim" },
  { value: "nao", label: "Não" },
];

export const ESTRUTURADO_OPTIONS = [
  { value: "80_mais", label: ">= 80%" },
  { value: "60_80", label: "60% - 80%" },
  { value: "40_60", label: "40% - 60%" },
  { value: "menos_40", label: "< 40%" },
];

export const TIPOS_ACOES_OPTIONS = [
  { value: "leitura", label: "Leitura" },
  { value: "escrita", label: "Escrita" },
  { value: "delecao", label: "Deleção" },
  { value: "compressao", label: "Compressão / Descompressão" },
  { value: "movimentacao", label: "Movimentação" },
];

// ==================== MAPPINGS ====================

const DECISAO_RESULTADO: Record<string, string> = {
  exclusivamente_regras: "Viável",
  principalmente_regras: "Viável",
  alguma_subjetividade: "Viável",
  principalmente_subjetivo: "Baixa Viabilidade",
  exclusivamente_subjetivo: "Baixa Viabilidade",
};

const DECISAO_NUMERIC: Record<string, number> = {
  exclusivamente_regras: 0,
  principalmente_regras: 0,
  alguma_subjetividade: 0,
  principalmente_subjetivo: 0.8,
  exclusivamente_subjetivo: 1,
};

const ENTRADA_RESULTADO: Record<string, string> = {
  nao_digital_nao_estruturado: "Baixa Viabilidade",
  nao_digital_estruturado: "Primeiro Digitalize",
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
  significativa: "Aguardar Alterações",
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

const PICOS_SCORE: Record<string, number | string> = {
  regular: 1,
  raro_previsivel: 2,
  raro_imprevisivel: 3,
  sem_picos: "N/A",
};

const ETAPAS_SCORE: Record<string, number> = {
  "1_50": 0.1,
  "51_100": 0.2,
  "101_200": 0.4,
  "201_300": 0.7,
  "301_mais": 1,
};

const DIFICULDADE_SCORE: Record<string, number> = {
  linear: 0.1,
  simples: 0.3,
  complexas: 0.7,
};

const APLICACOES_SCORE: Record<string, number> = {
  "1": 0.1,
  "2_3": 0.3,
  "4_5": 0.7,
  mais_5: 1,
};

const CITRIX_SCORE: Record<string, number> = {
  sim: 1.6,
  nao: 1,
};

const ESCANEADOS_SCORE: Record<string, number> = {
  sim: 1.6,
  nao: 1,
};

const ESTRUTURADO_SCORE: Record<string, number> = {
  "80_mais": 0,
  "60_80": 0.4,
  "40_60": 0.7,
  menos_40: 1,
};

// ==================== CALCULATION ====================

export function calculateRPA(inputs: RPAInputs): RPAResults {
  // === VIABILITY ===
  const resultado1 = DECISAO_RESULTADO[inputs.decisaoRegras] ?? "";
  const resultado2 = ENTRADA_RESULTADO[inputs.entradaDados] ?? "";
  const resultado3 = ESTABILIDADE_SCORE[inputs.mudancaProcesso] ?? 0;
  const resultado4 = ESTABILIDADE_SCORE[inputs.mudancaSistema] ?? 0;

  // Hierarchical viability (N)
  let viabilidade: string;
  if (resultado1 === "Baixa Viabilidade") {
    viabilidade = "Baixa Viabilidade";
  } else if (resultado2 === "Baixa Viabilidade") {
    viabilidade = "Baixa Viabilidade";
  } else if (resultado2 === "Primeiro Digitalize") {
    viabilidade = "Primeiro Digitalize";
  } else if (resultado3 === "Aguardar Alterações" || resultado4 === "Aguardar Alterações") {
    viabilidade = "Aguardar Alterações";
  } else {
    viabilidade = "Viável";
  }

  // Resultado da Viabilidade (O) - numeric sum
  const numG = DECISAO_NUMERIC[inputs.decisaoRegras] ?? 0;
  const numI = ENTRADA_NUMERIC[inputs.entradaDados] ?? 0;
  const numK = typeof resultado3 === "number" ? resultado3 : 0;
  const numM = typeof resultado4 === "number" ? resultado4 : 0;
  const resultadoViabilidade = numG + numI + numK + numM;

  // CAPTCHA (Q)
  const recomendacaoCaptcha =
    inputs.captcha === "sim"
      ? "Comunicar cliente sobre a premissa de contratação do 'Anti-Captcha', caso contrário, a automação não será possível"
      : "";

  // === METRICS ===
  // Z: Horas Investidas = (T * S) / 60
  const horasInvestidas = (inputs.tempoMedioTransacao * inputs.volumeTransacoes) / 60;

  // AA: Custo Médio dos Envolvidos = V / U
  const custoMedioEnvolvidos =
    inputs.qtdColaboradores > 0 ? inputs.custoTotalMensal / inputs.qtdColaboradores : 0;

  // AB: Correção Dias
  const correcaoDias = CORRECAO_DIAS[inputs.frequencia] ?? 1;

  // AC: FTE Investido = Z / (X * divisor)
  const fteDivisor = getFteDivisor(inputs.frequencia, inputs.mediaDiasMes);
  const fteDenominator = inputs.cargaHorariaDiaria * fteDivisor;
  const fteInvestido = fteDenominator > 0 ? horasInvestidas / fteDenominator : 0;

  // AD: Custo da Transação = (Custo Total Mensal * FTE Investido) / Volume de Transações
  const custoTransacao = inputs.volumeTransacoes > 0 ? (inputs.custoTotalMensal * fteInvestido) / inputs.volumeTransacoes : 0;

  // AE: Transações por FTE = S / U
  const transacoesPorFTE =
    inputs.qtdColaboradores > 0 ? inputs.volumeTransacoes / inputs.qtdColaboradores : 0;

  // AF: Custo por FTE = V / U
  const custoPorFTE = custoMedioEnvolvidos;

  // W: Custo de Retrabalho = (Taxa de Erro * Volume de Transações) * Custo da Transação
  const custoRetrabalho = (inputs.mediaErrosHumanos / 100) * inputs.volumeTransacoes * custoTransacao;

  // === COMPLEXITY SCORES ===
  const resultado5 = PICOS_SCORE[inputs.picosProcesso] ?? "N/A";
  const resultado6 = ETAPAS_SCORE[inputs.qtdEtapas] ?? 0.1;
  const resultado7 = DIFICULDADE_SCORE[inputs.dificuldadeDecisoes] ?? 0.1;
  const resultado8 = APLICACOES_SCORE[inputs.qtdAplicacoes] ?? 0.1;
  const resultado9 = CITRIX_SCORE[inputs.citrixVDI] ?? 1;
  const resultado10 = ESCANEADOS_SCORE[inputs.dadosEscaneados] ?? 1;
  const resultado11 = ESTRUTURADO_SCORE[inputs.percentualEstruturado] ?? 0;

  // === AUTOMATION & EFFORT ===
  // AY: % Automação = AT * (1 - AN - 50%*AW - 10%*AL)
  const AT = inputs.percentualDigital / 100;
  const AN = inputs.mediaCasosIncompletos / 100;
  const AW = resultado11;
  const AL = resultado7;
  const rawAutomacao = AT * (1 - AN - 0.5 * AW - 0.1 * AL);
  const percentualAutomacao = Math.max(0, rawAutomacao);

  // AZ: % Esforço = (10%*O + 10%*AJ + 10%*AO + 30%*AL + 40%*AW) * AQ * AU
  const O = resultadoViabilidade;
  const AJ = resultado6;
  const AO = resultado8;
  const AQ = resultado9;
  const AU = resultado10;
  const rawEsforco = (0.1 * O + 0.1 * AJ + 0.1 * AO + 0.3 * AL + 0.4 * AW) * AQ * AU;
  const percentualEsforco = Math.min(rawEsforco, 1);

  // BA: Esforço
  let esforco: string;
  if (percentualEsforco <= 0.2999) esforco = "Baixo Esforço";
  else if (percentualEsforco <= 0.5999) esforco = "Médio Esforço";
  else esforco = "Alto Esforço";

  // BB: Base de Horas de Desenvolvimento
  let horasDevBase: number;
  if (esforco === "Baixo Esforço") horasDevBase = 100;
  else if (esforco === "Médio Esforço") horasDevBase = 143;
  else horasDevBase = 186;

  // BL: Horas de Margem = (BB + BC + BD + BF) * BG
  const BG = inputs.margemPercentual / 100;
  const horasMargem = (horasDevBase + inputs.documentacao + inputs.homologacao + inputs.acrescimoHoras) * BG;

  // BH: Proposta de Horas
  let propostaHoras: number | string;
  if (viabilidade === "Baixa Viabilidade") {
    propostaHoras = "Baixa Viabilidade";
  } else {
    const subtotal = horasDevBase + inputs.documentacao + inputs.homologacao + inputs.operacaoAssistida + inputs.acrescimoHoras;
    propostaHoras = subtotal * (1 + BG);
  }

  // BJ: Horas de Sustentação
  let horasSustentacao: number | string;
  let sustentacaoDiariaMin = 0;
  if (typeof propostaHoras === "string") {
    horasSustentacao = "";
  } else {
    const BI = inputs.percentualSustentacao / 100;
    horasSustentacao = Math.ceil((propostaHoras - inputs.operacaoAssistida) * BI - BG);
    if (horasSustentacao < 0) horasSustentacao = 0;
    // BK: Sustentação Diária (min) = (BJ / 21) * 60
    sustentacaoDiariaMin = typeof horasSustentacao === "number" ? (horasSustentacao / 21) * 60 : 0;
  }

  // BN: Estimativa de Retorno Mensal = ((AA * AY) * AC) + W
  const beneficiosMensais = (custoMedioEnvolvidos * percentualAutomacao * fteInvestido) + custoRetrabalho;

  // BO: Estimativa de Retorno Anual = BN * 12
  const beneficiosAnuais = beneficiosMensais * 12;

  // BS: Payback Estimado = (Recorrente Anual / Retorno Anual) * 12
  let paybackEstimado = 0;
  if (beneficiosAnuais > 0) {
    paybackEstimado = (inputs.custoMedioRPA * 12 / beneficiosAnuais) * 12;
  }

  return {
    resultado1,
    resultado2,
    resultado3,
    resultado4,
    viabilidade,
    resultadoViabilidade,
    recomendacaoCaptcha,
    horasInvestidas,
    custoMedioEnvolvidos,
    correcaoDias,
    fteInvestido,
    custoTransacao,
    transacoesPorFTE,
    custoPorFTE,
    custoRetrabalho,
    resultado5,
    resultado6,
    resultado7,
    resultado8,
    resultado9,
    resultado10,
    resultado11,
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

export const AREA_OPTIONS = [
  "Almoxarifado / Estoque",
  "Assistência Técnica",
  "Atendimento ao Cliente",
  "Atendimento Corporativo",
  "Auditoria Externa",
  "Auditoria Interna",
  "Cadastros",
  "Central de Notas",
  "Comercial",
  "Compliance",
  "Comunicação Interna",
  "Compras / Suprimentos",
  "Compras Internacionais / Importação",
  "Contabilidade",
  "Contratos",
  "Controladoria",
  "Customer Success",
  "Custos",
  "Desenvolvimento de Negócios",
  "Digitalização e Transformação Digital",
  "Diretoria / Presidência",
  "Engenharia",
  "Eventos e Promoções",
  "Expedição",
  "Exportação / Vendas Internacionais",
  "Facilities / Serviços Gerais",
  "Faturamento",
  "Financeiro",
  "Fiscal / Tributário",
  "Gerenciamento de Riscos",
  "Governança",
  "Inovação",
  "Inteligência Artificial / Automação",
  "Inteligência de Mercado",
  "Jurídico",
  "Logística",
  "Manutenção de Frotas",
  "Manutenção Industrial",
  "Marketing",
  "Merchandising",
  "Mídia / Publicidade",
  "Ouvidoria",
  "Parcerias e Alianças",
  "Pesquisa e Desenvolvimento (P&D)",
  "Planejamento de Demanda",
  "Planejamento e Controle de Produção (PCP)",
  "Planejamento e Controle Orçamentário (PCO)",
  "Planejamento Estratégico",
  "Produção / Operações",
  "Produção Criativa",
  "Projetos / PMO",
  "Qualidade / Melhoria Contínua",
  "Recursos Humanos (RH)",
  "Relacionamento com o Cliente / SAC",
  "Responsabilidade Social",
  "Saúde e Segurança do Trabalho",
  "Segurança da Informação",
  "Sustentabilidade / ESG",
  "Tecnologia da Informação (TI)",
  "Tecnologia em Produto / Serviços",
];

export const DEFAULT_RPA_INPUTS: RPAInputs = {
  clienteId: null,
  cliente: "",
  area: "",
  responsavel: "",
  nomeAutomacao: "",
  passoAPasso: "",
  sistemasUtilizados: "",
  clienteJaPossuiApis: "",
  linkEspecificacao: "",
  decisaoRegras: "",
  entradaDados: "",
  mudancaProcesso: "",
  mudancaSistema: "",
  captcha: "",
  frequencia: "",
  volumeTransacoes: 0,
  tempoMedioTransacao: 0,
  qtdColaboradores: 0,
  custoTotalMensal: 0,
  cargaHorariaDiaria: 0,
  mediaDiasMes: 0,
  mediaErrosHumanos: 0,
  picosProcesso: "",
  qtdEtapas: "",
  dificuldadeDecisoes: "",
  mediaCasosIncompletos: 0,
  qtdAplicacoes: "",
  citrixVDI: "",
  tiposAcoes: [],
  percentualDigital: 0,
  dadosEscaneados: "",
  percentualEstruturado: "",
  documentacao: 0,
  homologacao: 0,
  operacaoAssistida: 0,
  acrescimoHoras: 0,
  margemPercentual: 15,
  percentualSustentacao: 5,
  custoMedioRPA: 200,
  custoImplantacao: 0,
  comentarios: "",
};
