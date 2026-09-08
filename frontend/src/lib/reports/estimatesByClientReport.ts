import * as XLSX from 'xlsx';
import { apiGetEstimates } from '@/lib/api';
import { enrichEstimateRow } from '@/lib/estimate-metrics';

// Rótulos amigáveis pros campos brutos da estimativa (tabela `estimates`), na ordem em que
// devem aparecer no CSV: identificação → Calculadora (RPA e IA) → métricas → financeiro bruto
// → metadados. Qualquer campo do banco que não esteja aqui ainda entra no CSV (com o nome
// bruto da coluna) — ver `mapRow` — pra nunca deixar um campo novo de fora silenciosamente.
const FIELD_LABELS: Record<string, string> = {
  id: 'ID',
  cliente: 'Cliente',
  client_id: 'ID do Cliente',
  nome: 'Nome da Automação/Agente',
  type: 'Tipo',
  area: 'Área',
  responsavel: 'Responsável',
  sistemas_utilizados: 'Sistemas Utilizados',
  cliente_ja_possui_apis: 'Cliente já possui APIs',
  passo_a_passo: 'Passo a Passo',
  link_especificacao: 'Link Especificação',
  entrada_dados: 'Entrada de Dados',
  // RPA
  decisao_regras: 'Decisão por Regras (RPA)',
  mudanca_processo: 'Mudança de Processo (RPA)',
  mudanca_sistema: 'Mudança de Sistema (RPA)',
  captcha: 'Captcha (RPA)',
  picos_processo: 'Picos de Processo (RPA)',
  citrix_vdi: 'Citrix/VDI (RPA)',
  tipos_acoes: 'Tipos de Ações (RPA)',
  percentual_estruturado: 'Percentual Estruturado (RPA)',
  // IA
  padrao_erp: 'Padrão ERP (IA)',
  nivel_raciocinio: 'Nível de Raciocínio (IA)',
  estabilidade_processo: 'Estabilidade do Processo (IA)',
  estabilidade_sistemas: 'Estabilidade dos Sistemas (IA)',
  autenticacao_avancada: 'Autenticação Avançada (IA)',
  aprendizado_continuo: 'Aprendizado Contínuo (IA)',
  apis_integrados: 'APIs Integradas (IA)',
  percentual_nao_estruturado: 'Percentual Não Estruturado (IA)',
  // Métricas
  frequencia: 'Frequência',
  volume_transacoes: 'Volume de Transações',
  tempo_medio_transacao: 'Tempo Médio por Transação (min)',
  qtd_colaboradores: 'Qtd. Colaboradores',
  custo_total_mensal: 'Custo Total Mensal Atual (R$)',
  carga_horaria_diaria: 'Carga Horária Diária (h)',
  media_dias_mes: 'Média de Dias no Mês',
  media_erros_humanos: 'Média de Erros Humanos',
  qtd_etapas: 'Qtd. Etapas',
  dificuldade_decisoes: 'Dificuldade de Decisões',
  media_casos_incompletos: 'Média de Casos Incompletos',
  qtd_aplicacoes: 'Qtd. Aplicações',
  percentual_digital: 'Percentual Digital',
  dados_escaneados: 'Dados Escaneados',
  documentacao: 'Documentação (h)',
  homologacao: 'Homologação (h)',
  operacao_assistida: 'Operação Assistida (h)',
  acrescimo_horas: 'Acréscimo de Horas',
  // Financeiro bruto (Calculadora)
  margem_percentual: 'Margem (%)',
  percentual_sustentacao: 'Percentual de Sustentação',
  custo_medio_rpa: 'Valor Recorrente Mensal (R$)',
  custo_implantacao: 'Custo de Implantação (R$)',
  margem_recorrente: 'Margem Recorrente (%)',
  comentarios: 'Comentários',
  // Metadados
  ativo: 'Ativo',
  created_by_name: 'Criado por',
  created_by: 'Criado por (ID)',
  saved_at: 'Salvo em',
  updated_at: 'Atualizado em',
};

// Campos calculados (Painel Executivo) — não vêm do banco, são derivados via enrichEstimateRow.
// Mesma ordem das colunas da tabela de detalhe do Painel Executivo (ClientAnalysis.tsx,
// DETAIL_COLUMN_DEFS) — Horas, Hrs Sustentação, Val. Recorrente/Mês, Recorrência Anual,
// Retorno Anual, ROI%, Payback, Break Even, FTE As Is, FTE To Be, Retrabalho — mais FTE
// Liberado, que só existe aqui no relatório. "% Sustentação" já vem como campo bruto
// (percentual_sustentacao, na seção de campos da Calculadora).
const COMPUTED_LABELS: Record<string, string> = {
  horas: 'Horas',
  horasSustentacao: 'Hrs Sustentação',
  valorRecorrenteComMargem: 'Valor Recorrente com Margem (R$)',
  investimentoAnual: 'Recorrência Anual (R$)',
  retornoAnualEstimado: 'Retorno Anual (R$)',
  roiPercentual: 'ROI (%)',
  paybackMeses: 'Payback (meses)',
  breakEven: 'Break Even (R$/mês)',
  fteAtual: 'FTE As Is',
  ftePosAutomacao: 'FTE To Be',
  fteLiberado: 'FTE Liberado',
  custoRetrabalho: 'Retrabalho (R$)',
};

function formatCell(value: unknown): string | number {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.join('; ');
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleString('pt-BR');
  }
  if (typeof value === 'number' || typeof value === 'string') return value;
  return String(value);
}

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

// Horas/Hrs Sustentação podem vir como texto da calculadora (ex.: "Baixa viabilidade") em vez
// de número, quando o processo não é viável de automatizar — nesse caso mantém o texto.
function roundOrKeep(value: number | string): number | string {
  return typeof value === 'string' ? value : round2(value);
}

// Uma estimativa malformada não pode derrubar o relatório inteiro — se o cálculo falhar,
// os campos financeiros calculados dessa linha ficam em branco, e o resto do CSV segue normal.
function computeFields(row: any): Record<string, number | string> {
  try {
    const e = enrichEstimateRow(row);
    return {
      horas: roundOrKeep(e.propostaHoras),
      horasSustentacao: roundOrKeep(e.horasSustentacao),
      valorRecorrenteComMargem: round2(e.recorrenteComMargem),
      investimentoAnual: round2(e.investimentoAnual),
      retornoAnualEstimado: round2(e.retornoAnual),
      roiPercentual: round2(e.roi),
      paybackMeses: round2(e.payback),
      // Mesma fórmula do ClientAnalysis.tsx (breakEvenDefault): benefício anual ÷ 12.
      breakEven: round2(e.retornoAnual / 12),
      fteAtual: round2(e.fteAsIs),
      ftePosAutomacao: round2(e.fteToBe),
      fteLiberado: round2(e.fteAsIs - e.fteToBe),
      custoRetrabalho: round2(e.custoRetrabalho),
    };
  } catch {
    return Object.fromEntries(Object.keys(COMPUTED_LABELS).map(k => [k, '']));
  }
}

function mapRow(row: any): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  Object.keys(FIELD_LABELS).forEach(key => {
    if (key in row) out[FIELD_LABELS[key]] = formatCell(row[key]);
  });
  // Campo do banco sem rótulo mapeado (ex.: coluna nova adicionada depois) — ainda assim
  // entra no CSV, com o nome bruto da coluna, pra nunca ficar de fora silenciosamente.
  Object.keys(row).forEach(key => {
    if (!(key in FIELD_LABELS)) out[key] = formatCell(row[key]);
  });
  const computed = computeFields(row);
  Object.keys(COMPUTED_LABELS).forEach(key => {
    out[COMPUTED_LABELS[key]] = computed[key];
  });
  return out;
}

// Gera e baixa o CSV com todas as estimativas cadastradas, agrupadas por cliente (linhas
// ordenadas por cliente, depois por nome da automação/agente).
export async function downloadEstimatesByClientCSV(): Promise<void> {
  const estimates = await apiGetEstimates();
  if (estimates.length === 0) {
    throw new Error('Nenhuma estimativa cadastrada ainda.');
  }

  const sorted = estimates.slice().sort((a, b) => {
    const c = (a.cliente ?? '').localeCompare(b.cliente ?? '', 'pt-BR');
    return c !== 0 ? c : (a.nome ?? '').localeCompare(b.nome ?? '', 'pt-BR');
  });

  const rows = sorted.map(mapRow);

  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws, { FS: ';' });
  // BOM no início — sem isso o Excel no Windows abre acentos quebrados em CSV UTF-8.
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `estimativas-por-cliente-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
