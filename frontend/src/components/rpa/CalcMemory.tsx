import { useState } from 'react';
import { ChevronDown, Calculator } from 'lucide-react';
import { cn } from '@/lib/utils';
import { RPAInputs, RPAResults } from '@/lib/rpa-calculator';
import { AIInputs, AIResults } from '@/lib/ai-calculator';

// ── Types ─────────────────────────────────────────────────────────────────────

interface CalcStep {
  code?: string;
  label: string;
  formula: string;
  substituted?: string;
  result: string;
  highlight?: boolean;
}

export interface CalcGroup {
  title: string;
  steps: CalcStep[];
}

// ── Formatters ────────────────────────────────────────────────────────────────

const fmtN = (v: number, dec = 4) => v.toLocaleString('pt-BR', { maximumFractionDigits: dec });
const fmtPct = (v: number) => `${(v * 100).toFixed(2)}%`;
const fmtBRL = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtH = (v: number) => `${fmtN(v, 2)}h`;

// ── Helpers ───────────────────────────────────────────────────────────────────

function fteDivisorLabel(freq: string, mediaDias: number): string {
  switch (freq) {
    case 'diario':         return '1 (diário)';
    case 'semanal':        return '5 (semanal)';
    case 'quinzenal':      return '10 (quinzenal)';
    case 'mensal':         return `${mediaDias} (mensal)`;
    case 'quadrimestral':  return `${mediaDias * 4} (quadrimestral)`;
    case 'anualmente':     return `${mediaDias * 12} (anual)`;
    default:               return String(mediaDias);
  }
}

function fteDivisorVal(freq: string, mediaDias: number): number {
  switch (freq) {
    case 'diario':         return 1;
    case 'semanal':        return 5;
    case 'quinzenal':      return 10;
    case 'mensal':         return mediaDias;
    case 'quadrimestral':  return mediaDias * 4;
    case 'anualmente':     return mediaDias * 12;
    default:               return mediaDias;
  }
}

// ── RPA step builder ──────────────────────────────────────────────────────────

export function buildRPASteps(inputs: RPAInputs, results: RPAResults): CalcGroup[] {
  const divisorVal = fteDivisorVal(inputs.frequencia, inputs.mediaDiasMes);
  const divisorLbl = fteDivisorLabel(inputs.frequencia, inputs.mediaDiasMes);
  const BG = inputs.margemPercentual / 100;
  const BI = inputs.percentualSustentacao / 100;
  const subtotal = typeof results.propostaHoras === 'number' ? results.propostaHoras / (1 + BG) : 0;

  return [
    {
      title: 'Viabilidade',
      steps: [
        {
          code: 'G',
          label: 'Decisão por Regras',
          formula: 'Mapeamento da opção selecionada',
          result: results.resultado1 || '—',
        },
        {
          code: 'I',
          label: 'Entrada de Dados',
          formula: 'Mapeamento da opção selecionada',
          result: String(results.resultado2) || '—',
        },
        {
          code: 'K',
          label: 'Estabilidade do Processo',
          formula: 'Mapeamento da opção selecionada',
          result: String(results.resultado3) || '—',
        },
        {
          code: 'M',
          label: 'Estabilidade do Sistema',
          formula: 'Mapeamento da opção selecionada',
          result: String(results.resultado4) || '—',
        },
        {
          code: 'N',
          label: 'Viabilidade Geral',
          formula: 'Hierarquia: Baixa > Digitalizar > Aguardar > Viável',
          result: results.viabilidade || '—',
          highlight: true,
        },
        {
          code: 'O',
          label: 'Score de Viabilidade',
          formula: 'Soma dos scores numéricos de G + I + K + M',
          result: fmtN(results.resultadoViabilidade),
        },
      ],
    },
    {
      title: 'Métricas do Processo',
      steps: [
        {
          code: 'Z',
          label: 'Horas Investidas',
          formula: '(Vol. Transações × Tempo Médio por Transação) / 60',
          substituted: `(${fmtN(inputs.volumeTransacoes, 0)} × ${fmtN(inputs.tempoMedioTransacao, 0)}) / 60`,
          result: fmtH(results.horasInvestidas),
        },
        {
          code: 'AA',
          label: 'Custo Médio por Colaborador',
          formula: 'Custo Total Mensal / Qtd. Colaboradores',
          substituted: `${fmtBRL(inputs.custoTotalMensal)} / ${fmtN(inputs.qtdColaboradores, 0)}`,
          result: fmtBRL(results.custoMedioEnvolvidos),
        },
        {
          code: '—',
          label: 'Divisor de Frequência',
          formula: 'Diário=1 | Semanal=5 | Quinzenal=10 | Mensal=dias | Quadrim.=dias×4 | Anual=dias×12',
          result: divisorLbl,
        },
        {
          code: 'AC',
          label: 'FTE Investido',
          formula: 'Horas Investidas / (Carga Horária Diária × Divisor)',
          substituted: `${fmtH(results.horasInvestidas)} / (${fmtN(inputs.cargaHorariaDiaria, 0)}h × ${divisorVal})`,
          result: fmtN(results.fteInvestido),
          highlight: true,
        },
        {
          code: 'AD',
          label: 'Custo da Transação (Atividade)',
          formula: '(Custo Total Mensal × FTE Investido) / Vol. Transações',
          substituted: `(${fmtBRL(inputs.custoTotalMensal)} × ${fmtN(results.fteInvestido)}) / ${fmtN(inputs.volumeTransacoes, 0)}`,
          result: fmtBRL(results.custoTransacao),
          highlight: true,
        },
        {
          code: 'AE',
          label: 'Transações por FTE',
          formula: 'Vol. Transações / Qtd. Colaboradores',
          substituted: `${fmtN(inputs.volumeTransacoes, 0)} / ${fmtN(inputs.qtdColaboradores, 0)}`,
          result: fmtN(results.transacoesPorFTE, 2),
        },
        {
          code: 'W',
          label: 'Custo de Retrabalho',
          formula: '(% Erros / 100 × Vol. Transações) × Custo da Transação',
          substituted: `(${fmtN(inputs.mediaErrosHumanos)}% × ${fmtN(inputs.volumeTransacoes, 0)}) × ${fmtBRL(results.custoTransacao)}`,
          result: fmtBRL(results.custoRetrabalho),
        },
      ],
    },
    {
      title: 'Scores de Complexidade',
      steps: [
        { code: 'AI', label: 'Picos do Processo',       formula: 'Regular=1 | Raro prev.=2 | Raro imprev.=3 | Sem picos=N/A', result: String(results.resultado5) },
        { code: 'AJ', label: 'Nº de Etapas',            formula: '1-50=0,1 | 51-100=0,2 | 101-200=0,4 | 201-300=0,7 | >301=1',  result: fmtN(results.resultado6) },
        { code: 'AL', label: 'Dificuldade de Decisões', formula: 'Linear=0,1 | Simples=0,3 | Complexas=0,7',                     result: fmtN(results.resultado7) },
        { code: 'AO', label: 'Qtd. Aplicações',          formula: '1=0,1 | 2-3=0,3 | 4-5=0,7 | >5=1',                           result: fmtN(results.resultado8) },
        { code: 'AQ', label: 'Citrix / VDI',             formula: 'Sim=1,6 | Não=1 (multiplicador)',                             result: fmtN(results.resultado9) },
        { code: 'AU', label: 'Dados Escaneados',          formula: 'Sim=1,6 | Não=1 (multiplicador)',                             result: fmtN(results.resultado10) },
        { code: 'AW', label: '% Dados Não Estruturados', formula: '≥80%=0 | 60-80%=0,4 | 40-60%=0,7 | <40%=1',                  result: fmtN(results.resultado11) },
      ],
    },
    {
      title: '% Automação & Esforço',
      steps: [
        {
          code: 'AY',
          label: '% Automação',
          formula: '%Digital × (1 − %Incompletos − 50%×AW − 10%×AL)',
          substituted: `${fmtPct(inputs.percentualDigital / 100)} × (1 − ${fmtPct(inputs.mediaCasosIncompletos / 100)} − 50%×${fmtN(results.resultado11)} − 10%×${fmtN(results.resultado7)})`,
          result: fmtPct(results.percentualAutomacao),
          highlight: true,
        },
        {
          code: 'AZ',
          label: '% Esforço',
          formula: '(10%×O + 10%×AJ + 10%×AO + 30%×AL + 40%×AW) × AQ × AU',
          substituted: `(10%×${fmtN(results.resultadoViabilidade)} + 10%×${fmtN(results.resultado6)} + 10%×${fmtN(results.resultado8)} + 30%×${fmtN(results.resultado7)} + 40%×${fmtN(results.resultado11)}) × ${fmtN(results.resultado9)} × ${fmtN(results.resultado10)}`,
          result: fmtPct(results.percentualEsforco),
          highlight: true,
        },
        {
          code: 'BA',
          label: 'Classificação do Esforço',
          formula: '≤30% → Baixo | ≤60% → Médio | >60% → Alto',
          result: results.esforco,
        },
        {
          code: 'BB',
          label: 'Base de Horas de Desenvolvimento',
          formula: 'Baixo Esforço=100h | Médio=143h | Alto=186h',
          result: fmtH(results.horasDevBase),
          highlight: true,
        },
      ],
    },
    {
      title: 'Proposta de Horas & Retorno',
      steps: [
        {
          code: 'BL',
          label: 'Horas de Margem',
          formula: '(BB + Documentação + Homologação + Acréscimo) × Margem%',
          substituted: `(${fmtH(results.horasDevBase)} + ${inputs.documentacao}h + ${inputs.homologacao}h + ${inputs.acrescimoHoras}h) × ${fmtPct(BG)}`,
          result: fmtH(results.horasMargem),
        },
        {
          code: 'BH',
          label: 'Proposta de Horas',
          formula: '(BB + Doc + Homol + Op.Assistida + Acréscimo) × (1 + Margem%)',
          substituted: typeof results.propostaHoras === 'number'
            ? `${fmtH(subtotal)} × (1 + ${fmtPct(BG)})`
            : '—',
          result: typeof results.propostaHoras === 'number' ? fmtH(results.propostaHoras) : String(results.propostaHoras),
          highlight: true,
        },
        {
          code: 'BJ',
          label: 'Horas de Sustentação',
          formula: 'ceil((BH − Op.Assistida) × %Sust. − Margem%)',
          substituted: typeof results.horasSustentacao === 'number' && typeof results.propostaHoras === 'number'
            ? `ceil((${fmtH(results.propostaHoras)} − ${inputs.operacaoAssistida}h) × ${fmtPct(BI)} − ${fmtPct(BG)})`
            : '—',
          result: typeof results.horasSustentacao === 'number' ? fmtH(results.horasSustentacao) : '—',
          highlight: true,
        },
        {
          code: 'BK',
          label: 'Sustentação Diária',
          formula: '(Horas de Sustentação / 21) × 60',
          substituted: typeof results.horasSustentacao === 'number'
            ? `(${fmtH(results.horasSustentacao)} / 21) × 60`
            : '—',
          result: `${fmtN(results.sustentacaoDiariaMin, 1)} min`,
        },
        {
          code: 'BN',
          label: 'Retorno Mensal Estimado',
          formula: '(Custo Médio × % Automação × FTE) + Custo Retrabalho',
          substituted: `(${fmtBRL(results.custoMedioEnvolvidos)} × ${fmtPct(results.percentualAutomacao)} × ${fmtN(results.fteInvestido)}) + ${fmtBRL(results.custoRetrabalho)}`,
          result: fmtBRL(results.beneficiosMensais),
          highlight: true,
        },
        {
          code: 'BO',
          label: 'Retorno Anual Estimado',
          formula: 'Retorno Mensal × 12',
          substituted: `${fmtBRL(results.beneficiosMensais)} × 12`,
          result: fmtBRL(results.beneficiosAnuais),
          highlight: true,
        },
        {
          code: 'BS',
          label: 'Payback Estimado',
          formula: '(Recorrente Anual / Retorno Anual) × 12',
          substituted: `(${fmtBRL(inputs.custoMedioRPA * 12)} / ${fmtBRL(results.beneficiosAnuais)}) × 12`,
          result: `${fmtN(results.paybackEstimado, 1)} meses`,
          highlight: true,
        },
      ],
    },
  ];
}

// ── AI step builder ───────────────────────────────────────────────────────────

export function buildAISteps(inputs: AIInputs, results: AIResults): CalcGroup[] {
  const divisorVal = fteDivisorVal(inputs.frequencia, inputs.mediaDiasMes);
  const divisorLbl = fteDivisorLabel(inputs.frequencia, inputs.mediaDiasMes);
  const BG = inputs.margemPercentual / 100;
  const BI = inputs.percentualSustentacao / 100;
  const subtotal = typeof results.propostaHoras === 'number' ? results.propostaHoras / (1 + BG) : 0;

  const AW_apis  = typeof results.resultadoAPIs          === 'number' ? results.resultadoAPIs          : 0;
  const AV_apl   = typeof results.resultadoAplicacoes    === 'number' ? results.resultadoAplicacoes    : 0;
  const AY_nstr  = typeof results.resultadoNaoEstruturado === 'number' ? results.resultadoNaoEstruturado : 0;
  const AU_dif   = typeof results.resultadoDificuldade    === 'number' ? results.resultadoDificuldade    : 0;
  const AX_scan  = typeof results.resultadoEscaneados     === 'number' ? results.resultadoEscaneados     : 0;
  const AT_etap  = typeof results.resultadoEtapas         === 'number' ? results.resultadoEtapas         : 0;
  const AS_aprd  = typeof results.resultadoAprendizado    === 'number' ? results.resultadoAprendizado    : 0;
  const P_proc   = typeof results.resultadoEstabProcesso  === 'number' ? results.resultadoEstabProcesso  : 0;
  const Q_sist   = typeof results.resultadoEstabSistemas  === 'number' ? results.resultadoEstabSistemas  : 0;
  const N_rac    = typeof results.resultadoRaciocinio     === 'number' ? results.resultadoRaciocinio     : 0;

  return [
    {
      title: 'Viabilidade',
      steps: [
        {
          code: 'N',
          label: 'Nível de Raciocínio',
          formula: 'Linear=0 | Decisório=0,25 | Autônomo=0,75 | Adaptativo=1',
          result: fmtN(N_rac) || '—',
        },
        {
          code: 'P',
          label: 'Estabilidade do Processo',
          formula: 'Nenhuma=0 | Mínima=0,2 | Alguma=0,4 | Moderada=0,8 | Significativa=Aguardar',
          result: String(results.resultadoEstabProcesso) || '—',
        },
        {
          code: 'Q',
          label: 'Estabilidade dos Sistemas',
          formula: 'Nenhuma=0 | Mínima=0,2 | Alguma=0,4 | Moderada=0,8 | Significativa=Aguardar',
          result: String(results.resultadoEstabSistemas) || '—',
        },
        {
          code: 'R',
          label: 'Viabilidade Geral',
          formula: 'Hierarquia: Baixa > Digitalizar > Aguardar > Viável',
          result: results.viabilidade || '—',
          highlight: true,
        },
        {
          code: 'Score',
          label: 'Score de Viabilidade',
          formula: '40%×P + 40%×Q + 20%×N',
          substituted: `40%×${fmtN(P_proc)} + 40%×${fmtN(Q_sist)} + 20%×${fmtN(N_rac)}`,
          result: fmtN(results.resultadoViabilidade),
        },
      ],
    },
    {
      title: 'Métricas do Processo',
      steps: [
        {
          code: 'Z',
          label: 'Horas Investidas',
          formula: '(Vol. Transações × Tempo Médio por Transação) / 60',
          substituted: `(${fmtN(inputs.volumeTransacoes, 0)} × ${fmtN(inputs.tempoMedioTransacao, 0)}) / 60`,
          result: fmtH(results.horasInvestidas),
        },
        {
          code: 'AA',
          label: 'Custo Médio por Colaborador',
          formula: 'Custo Total Mensal / Qtd. Colaboradores',
          substituted: `${fmtBRL(inputs.custoTotalMensal)} / ${fmtN(inputs.qtdColaboradores, 0)}`,
          result: fmtBRL(results.custoMedioEnvolvidos),
        },
        {
          code: '—',
          label: 'Divisor de Frequência',
          formula: 'Diário=1 | Semanal=5 | Quinzenal=10 | Mensal=dias | Quadrim.=dias×4 | Anual=dias×12',
          result: divisorLbl,
        },
        {
          code: 'AC',
          label: 'FTE Investido',
          formula: 'Horas Investidas / (Carga Horária Diária × Divisor)',
          substituted: `${fmtH(results.horasInvestidas)} / (${fmtN(inputs.cargaHorariaDiaria, 0)}h × ${divisorVal})`,
          result: fmtN(results.fteInvestido),
          highlight: true,
        },
        {
          code: 'AD',
          label: 'Custo da Transação (Atividade)',
          formula: '(Custo Total Mensal × FTE Investido) / Vol. Transações',
          substituted: `(${fmtBRL(inputs.custoTotalMensal)} × ${fmtN(results.fteInvestido)}) / ${fmtN(inputs.volumeTransacoes, 0)}`,
          result: fmtBRL(results.custoTransacao),
          highlight: true,
        },
        {
          code: 'W',
          label: 'Custo de Retrabalho',
          formula: '(% Erros / 100 × Vol. Transações) × Custo da Transação',
          substituted: `(${fmtN(inputs.mediaErrosHumanos)}% × ${fmtN(inputs.volumeTransacoes, 0)}) × ${fmtBRL(results.custoTransacao)}`,
          result: fmtBRL(results.custoRetrabalho),
        },
      ],
    },
    {
      title: 'Scores de Complexidade',
      steps: [
        { code: 'AS', label: 'Aprendizado Contínuo',      formula: 'Não=0 | Feedback=0,5 | Flywheel=1',                      result: fmtN(AS_aprd) },
        { code: 'AT', label: 'Nº de Etapas',              formula: '1-50=0,1 | 51-100=0,2 | 101-200=0,4 | 201-300=0,7 | >301=1', result: fmtN(AT_etap) },
        { code: 'AU', label: 'Dificuldade de Decisões',   formula: 'Linear=0 | Simples=0,1 | Complexas=0,3',                 result: fmtN(AU_dif) },
        { code: 'AV', label: 'Qtd. Aplicações',           formula: '1=0,1 | 2-3=0,3 | 4-5=0,7 | >5=1',                      result: fmtN(AV_apl) },
        { code: 'AW', label: 'APIs Integrados',           formula: '0-2=0,05 | 3-5=0,25 | 6-10=0,5 | 11-20=0,75 | >20=1',  result: fmtN(AW_apis) },
        { code: 'AX', label: 'Dados Escaneados',          formula: 'Sim=1,5 | Não=1 (multiplicador)',                        result: fmtN(AX_scan) },
        { code: 'AY', label: '% Dados Não Estruturados',  formula: '0-10%=0 | 11-30%=0,25 | 31-50%=0,5 | 51-80%=0,75 | >80%=1', result: fmtN(AY_nstr) },
      ],
    },
    {
      title: '% Automação & Esforço',
      steps: [
        {
          code: 'Auto',
          label: '% Automação',
          formula: '%Digital × (1 − %Incompletos − 50%×AY − 10%×AU)',
          substituted: `${fmtPct(inputs.percentualDigital / 100)} × (1 − ${fmtPct(inputs.mediaCasosIncompletos / 100)} − 50%×${fmtN(AY_nstr)} − 10%×${fmtN(AU_dif)})`,
          result: fmtPct(results.percentualAutomacao),
          highlight: true,
        },
        {
          code: 'Esf',
          label: '% Esforço',
          formula: '(AW×7/28) + (AV×6/28) + (AY×5/28) + (AU×4/28) + (AX×3/28) + (AT×2/28) + (AS×1/28)',
          substituted: `(${fmtN(AW_apis)}×7) + (${fmtN(AV_apl)}×6) + (${fmtN(AY_nstr)}×5) + (${fmtN(AU_dif)}×4) + (${fmtN(AX_scan)}×3) + (${fmtN(AT_etap)}×2) + (${fmtN(AS_aprd)}×1) — tudo ÷28`,
          result: fmtPct(results.percentualEsforco),
          highlight: true,
        },
        {
          code: 'BA',
          label: 'Classificação do Esforço',
          formula: '≤30% → Baixo | ≤60% → Médio | >60% → Alto',
          result: results.esforco,
        },
        {
          code: 'BB',
          label: 'Base de Horas de Desenvolvimento',
          formula: 'Baixo Esforço=100h | Médio=143h | Alto=186h',
          result: fmtH(results.horasDevBase),
          highlight: true,
        },
      ],
    },
    {
      title: 'Proposta de Horas & Retorno',
      steps: [
        {
          code: 'BL',
          label: 'Horas de Margem',
          formula: '(BB + Documentação + Homologação + Acréscimo) × Margem%',
          substituted: `(${fmtH(results.horasDevBase)} + ${inputs.documentacao}h + ${inputs.homologacao}h + ${inputs.acrescimoHoras}h) × ${fmtPct(BG)}`,
          result: fmtH(results.horasMargem),
        },
        {
          code: 'BH',
          label: 'Proposta de Horas',
          formula: '(BB + Doc + Homol + Op.Assistida + Acréscimo) × (1 + Margem%)',
          substituted: typeof results.propostaHoras === 'number' ? `${fmtH(subtotal)} × (1 + ${fmtPct(BG)})` : '—',
          result: typeof results.propostaHoras === 'number' ? fmtH(results.propostaHoras) : String(results.propostaHoras),
          highlight: true,
        },
        {
          code: 'BJ',
          label: 'Horas de Sustentação',
          formula: 'ceil((BH − Op.Assistida) × %Sust. − Margem%)',
          substituted: typeof results.horasSustentacao === 'number' && typeof results.propostaHoras === 'number'
            ? `ceil((${fmtH(results.propostaHoras)} − ${inputs.operacaoAssistida}h) × ${fmtPct(BI)} − ${fmtPct(BG)})`
            : '—',
          result: typeof results.horasSustentacao === 'number' ? fmtH(results.horasSustentacao) : '—',
          highlight: true,
        },
        {
          code: 'BK',
          label: 'Sustentação Diária',
          formula: '(Horas de Sustentação / 21) × 60',
          substituted: typeof results.horasSustentacao === 'number'
            ? `(${fmtH(results.horasSustentacao)} / 21) × 60`
            : '—',
          result: `${fmtN(results.sustentacaoDiariaMin, 1)} min`,
        },
        {
          code: 'BN',
          label: 'Retorno Mensal Estimado',
          formula: '(Custo Médio × % Automação × FTE) + Custo Retrabalho',
          substituted: `(${fmtBRL(results.custoMedioEnvolvidos)} × ${fmtPct(results.percentualAutomacao)} × ${fmtN(results.fteInvestido)}) + ${fmtBRL(results.custoRetrabalho)}`,
          result: fmtBRL(results.beneficiosMensais),
          highlight: true,
        },
        {
          code: 'BO',
          label: 'Retorno Anual Estimado',
          formula: 'Retorno Mensal × 12',
          substituted: `${fmtBRL(results.beneficiosMensais)} × 12`,
          result: fmtBRL(results.beneficiosAnuais),
          highlight: true,
        },
        {
          code: 'BS',
          label: 'Payback Estimado',
          formula: '(Recorrente Anual / Retorno Anual) × 12',
          substituted: `(${fmtBRL(inputs.custoMedioRPA * 12)} / ${fmtBRL(results.beneficiosAnuais)}) × 12`,
          result: `${fmtN(results.paybackEstimado, 1)} meses`,
          highlight: true,
        },
      ],
    },
  ];
}

// ── Component ─────────────────────────────────────────────────────────────────

interface CalcMemoryProps {
  groups: CalcGroup[];
  standalone?: boolean;
}

function GroupTable({ group, defaultExpanded = true }: { group: CalcGroup; defaultExpanded?: boolean }) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  return (
    <div className="border-b border-border last:border-0">
      <button
        type="button"
        onClick={() => setExpanded(v => !v)}
        className="flex items-center gap-2 w-full px-4 py-2 bg-muted/20 hover:bg-muted/40 transition-colors text-left"
      >
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex-1">
          {group.title}
        </span>
        <ChevronDown className={cn('w-3 h-3 text-muted-foreground transition-transform', !expanded && '-rotate-90')} />
      </button>
      {expanded && (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-muted/10 border-b border-border">
                <th className="text-left px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider w-10">Cód.</th>
                <th className="text-left px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider w-44">Variável</th>
                <th className="text-left px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Fórmula</th>
                <th className="text-left px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Valores Substituídos</th>
                <th className="text-right px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider w-36">Resultado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {group.steps.map((step) => (
                <tr
                  key={step.label}
                  className={cn('hover:bg-muted/20 transition-colors', step.highlight && 'bg-primary/5')}
                >
                  <td className="px-3 py-1.5 font-mono text-[10px] text-muted-foreground/60">{step.code ?? ''}</td>
                  <td className="px-3 py-1.5 text-xs text-foreground">{step.label}</td>
                  <td className="px-3 py-1.5 font-mono text-[10px] text-muted-foreground">{step.formula}</td>
                  <td className="px-3 py-1.5 font-mono text-[10px] text-muted-foreground/70">{step.substituted ?? '—'}</td>
                  <td className={cn('px-3 py-1.5 text-right font-mono text-[11px] font-semibold', step.highlight ? 'text-primary' : 'text-foreground')}>
                    {step.result}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function CalcMemory({ groups, standalone = false }: CalcMemoryProps) {
  const [open, setOpen] = useState(false);

  if (standalone) {
    return (
      <div className="space-y-0 glass-card overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/20">
          <Calculator className="w-4 h-4 text-muted-foreground" />
          <span className="font-display text-sm font-semibold text-foreground">Memória de Cálculo</span>
          <span className="text-xs text-muted-foreground ml-auto">Todos os passos intermediários do cálculo com valores atuais</span>
        </div>
        <div className="divide-y divide-border">
          {groups.map(g => <GroupTable key={g.title} group={g} defaultExpanded />)}
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 w-full px-4 py-3 text-left hover:bg-muted/30 transition-colors"
      >
        <Calculator className="w-4 h-4 text-muted-foreground" />
        <span className="font-display text-sm font-semibold text-foreground flex-1">Memória de Cálculo</span>
        <span className="text-xs text-muted-foreground mr-2">{open ? 'Ocultar' : 'Expandir'}</span>
        <ChevronDown className={cn('w-4 h-4 text-muted-foreground transition-transform', !open && '-rotate-90')} />
      </button>
      {open && (
        <div className="border-t border-border divide-y divide-border">
          {groups.map(g => <GroupTable key={g.title} group={g} defaultExpanded />)}
        </div>
      )}
    </div>
  );
}
