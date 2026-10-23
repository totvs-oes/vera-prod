import * as XLSX from 'xlsx';
import { apiGetEstimates, apiGetPipelineCards, apiGetPipelineColumns } from '@/lib/api';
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

// Colunas em R$ brutas — formatadas como texto no padrão pt-BR (vírgula decimal, ponto de
// milhar) em vez de número puro. Sem isso, o Excel em pt-BR (que é quem abre este CSV com ";"
// como separador) não reconhece "12345.67" como número — o ponto decimal só é válido no
// padrão en-US. As colunas calculadas em R$ (Painel Executivo) já saem formatadas assim
// direto de computeFields, abaixo.
const CURRENCY_RAW_FIELDS = new Set(['custo_total_mensal', 'custo_medio_rpa', 'custo_implantacao']);

function formatCurrencyBR(n: number): string {
  return (Number.isFinite(n) ? n : 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
      valorRecorrenteComMargem: formatCurrencyBR(e.recorrenteComMargem),
      investimentoAnual: formatCurrencyBR(e.investimentoAnual),
      retornoAnualEstimado: formatCurrencyBR(e.retornoAnual),
      roiPercentual: round2(e.roi),
      paybackMeses: round2(e.payback),
      // Mesma fórmula do ClientAnalysis.tsx (breakEvenDefault): benefício anual ÷ 12.
      breakEven: formatCurrencyBR(e.retornoAnual / 12),
      fteAtual: round2(e.fteAsIs),
      ftePosAutomacao: round2(e.fteToBe),
      fteLiberado: round2(e.fteAsIs - e.fteToBe),
      custoRetrabalho: formatCurrencyBR(e.custoRetrabalho),
    };
  } catch {
    return Object.fromEntries(Object.keys(COMPUTED_LABELS).map(k => [k, '']));
  }
}

// Resolve a etapa atual do Pipeline de cada cliente — pega o card mais recente (por
// updatedAt) entre os que pertencem àquele client_id, e traduz o columnId pro nome da coluna.
function buildEtapaAtualResolver(cards: any[], columns: any[]): (clientId: unknown) => string {
  const columnNameById = new Map(columns.map((c: any) => [c.id, c.name]));
  const latestCardByClientId = new Map<string, any>();
  cards.forEach((c: any) => {
    if (!c.clientId) return;
    const key = String(c.clientId);
    const current = latestCardByClientId.get(key);
    if (!current || new Date(c.updatedAt).getTime() > new Date(current.updatedAt).getTime()) {
      latestCardByClientId.set(key, c);
    }
  });
  return (clientId: unknown) => {
    if (clientId === null || clientId === undefined) return '';
    const card = latestCardByClientId.get(String(clientId));
    if (!card) return '';
    return columnNameById.get(card.columnId) ?? '';
  };
}

// Linha para um cliente que está no Pipeline mas não tem estimativa: mesmas colunas de `mapRow`
// (para o cabeçalho bater), mas só Cliente / ID do Cliente / Etapa preenchidos — o resto em branco.
function mapClientWithoutEstimate(
  clientName: string,
  clientId: string | number | null,
  etapaAtual: string
): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  out[FIELD_LABELS.id] = '';
  out[FIELD_LABELS.cliente] = clientName;
  out[FIELD_LABELS.client_id] = clientId ?? '';
  out['Etapa Atual do Pipeline'] = etapaAtual;
  Object.keys(FIELD_LABELS).forEach(key => {
    if (key === 'id' || key === 'cliente' || key === 'client_id') return;
    out[FIELD_LABELS[key]] = '';
  });
  Object.keys(COMPUTED_LABELS).forEach(key => {
    out[COMPUTED_LABELS[key]] = '';
  });
  return out;
}

const normName = (s: unknown): string => String(s ?? '').trim().toLowerCase();

// Clientes que têm card no Pipeline mas nenhuma estimativa (casando por client_id OU por nome,
// como no backfill). Retorna, por cliente distinto, o card mais recente (nome/id/etapa).
function buildClientsWithoutEstimates(
  estimates: any[],
  cards: any[],
  columns: any[]
): { clientName: string; clientId: string | number | null; etapa: string }[] {
  const columnNameById = new Map(columns.map((c: any) => [c.id, c.name]));
  const estIds = new Set(
    estimates.filter(e => e.client_id != null).map(e => String(e.client_id))
  );
  const estNomes = new Set(
    estimates.filter(e => e.cliente != null && String(e.cliente).trim() !== '').map(e => normName(e.cliente))
  );

  // Card mais recente por cliente distinto (chave: id se houver, senão nome).
  const latestByClient = new Map<string, any>();
  cards.forEach((c: any) => {
    const hasId = c.clientId != null;
    const name = c.clientName ?? '';
    if (!hasId && name.trim() === '') return; // sem como identificar o cliente
    const key = hasId ? `id:${String(c.clientId)}` : `nome:${normName(name)}`;
    const current = latestByClient.get(key);
    if (!current || new Date(c.updatedAt).getTime() > new Date(current.updatedAt).getTime()) {
      latestByClient.set(key, c);
    }
  });

  const result: { clientName: string; clientId: string | number | null; etapa: string }[] = [];
  latestByClient.forEach(card => {
    const hasEstimate =
      (card.clientId != null && estIds.has(String(card.clientId))) ||
      estNomes.has(normName(card.clientName));
    if (hasEstimate) return;
    result.push({
      clientName: card.clientName ?? '',
      clientId: card.clientId ?? '',
      etapa: columnNameById.get(card.columnId) ?? '',
    });
  });
  return result;
}

function mapRow(row: any, etapaAtual: string): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  out[FIELD_LABELS.id] = formatCell(row.id);
  out[FIELD_LABELS.cliente] = formatCell(row.cliente);
  out[FIELD_LABELS.client_id] = formatCell(row.client_id);
  out['Etapa Atual do Pipeline'] = etapaAtual;
  Object.keys(FIELD_LABELS).forEach(key => {
    if (key === 'id' || key === 'cliente' || key === 'client_id') return; // já colocados acima
    if (key in row) {
      out[FIELD_LABELS[key]] = CURRENCY_RAW_FIELDS.has(key)
        ? formatCurrencyBR(Number(row[key] ?? 0))
        : formatCell(row[key]);
    }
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

// Gera e baixa o XLSX com todas as estimativas cadastradas, agrupadas por cliente (linhas
// ordenadas por cliente, depois por nome da automação/agente). XLSX em vez de CSV evita de vez
// qualquer ambiguidade de separador decimal/coluna na hora de abrir — as colunas de valor (R$)
// já chegam formatadas em texto pt-BR (formatCurrencyBR) antes de virar planilha.
export async function downloadEstimatesByClientXLSX(): Promise<void> {
  const [estimates, cards, columns] = await Promise.all([
    apiGetEstimates(),
    apiGetPipelineCards(),
    apiGetPipelineColumns(),
  ]);
  const etapaAtualDoCliente = buildEtapaAtualResolver(cards, columns);

  const sorted = estimates.slice().sort((a, b) => {
    const c = (a.cliente ?? '').localeCompare(b.cliente ?? '', 'pt-BR');
    return c !== 0 ? c : (a.nome ?? '').localeCompare(b.nome ?? '', 'pt-BR');
  });

  const estimateRows = sorted.map(row => mapRow(row, etapaAtualDoCliente(row.client_id)));

  // Clientes do Pipeline sem estimativa — entram com as colunas de estimativa em branco.
  const semEstimativa = buildClientsWithoutEstimates(estimates, cards, columns)
    .map(c => mapClientWithoutEstimate(c.clientName, c.clientId, c.etapa));

  if (estimateRows.length === 0 && semEstimativa.length === 0) {
    throw new Error('Nenhuma estimativa ou cliente de pipeline para exportar.');
  }

  // Junta tudo e ordena por Cliente (sort estável preserva, dentro do cliente, a ordem por nome).
  const rows = [...estimateRows, ...semEstimativa].sort((a, b) =>
    String(a['Cliente'] ?? '').localeCompare(String(b['Cliente'] ?? ''), 'pt-BR')
  );

  // Cabeçalho fixado pela linha de estimativa (conjunto completo de colunas), para a ordem não
  // depender de qual linha ficou em primeiro após a ordenação por Cliente.
  const headerKeys = Object.keys(estimateRows[0] ?? semEstimativa[0] ?? {});
  const ws = XLSX.utils.json_to_sheet(rows, { header: headerKeys });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Estimativas por Cliente');
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `estimativas-por-cliente-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
