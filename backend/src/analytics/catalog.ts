// Catálogo de campos da camada analítica — a FONTE ÚNICA do que pode ser selecionado, agrupado
// e filtrado. O frontend busca este catálogo (GET /api/analytics/catalog) e monta a UI a partir
// dele; o compilador de consulta (queryCompiler.ts) só deixa virar SQL o que está aqui.
//
// SEGURANÇA: o campo `sql` é SEMPRE uma expressão escrita por desenvolvedor contra a view da
// fonte — NUNCA texto do usuário. O usuário só manda a `key` do campo; o compilador resolve a
// expressão por esta tabela (whitelist). Valores de filtro vão sempre por parâmetro ($n).

export type FieldType = 'number' | 'text' | 'date' | 'boolean' | 'enum';
export type FieldRole = 'dimension' | 'measure';
export type FieldUnit = 'currency' | 'percent' | 'months' | 'fte' | 'hours' | 'count' | null;

export interface CatalogField {
  key: string;
  label: string;
  type: FieldType;
  role: FieldRole;
  unit?: FieldUnit;
  // Expressão SQL contra a view da fonte (colunas "achatadas" da view). Whitelist.
  sql: string;
  // Valores conhecidos de um campo enum/boolean — ajuda a UI a montar o seletor de filtro.
  enumValues?: { value: string; label: string }[];
}

export interface CatalogSource {
  key: string;
  label: string;
  view: string;
  // Rótulo do "contar linhas" desta fonte (ex.: "Cards", "Estimativas").
  countLabel: string;
  fields: CatalogField[];
}

const BLOCK_ENUM = [
  { value: 'qualificacao', label: 'Qualificação' },
  { value: 'documentacao', label: 'Documentação' },
  { value: 'proposta', label: 'Proposta' },
  { value: 'cancelado', label: 'Cancelado' },
  { value: 'finalizado', label: 'Finalizado' },
];
const TEMPERATURE_ENUM = [
  { value: 'quente', label: 'Quente' },
  { value: 'morno', label: 'Morno' },
  { value: 'frio', label: 'Frio' },
];
const PRIORITY_ENUM = [
  { value: 'alta', label: 'Alta' },
  { value: 'media', label: 'Média' },
  { value: 'baixa', label: 'Baixa' },
];
const BOOL_ENUM = [
  { value: 'true', label: 'Sim' },
  { value: 'false', label: 'Não' },
];

// Mês a partir de uma coluna de data (dimensão temporal), no formato YYYY-MM.
const monthOf = (col: string) => `to_char(date_trunc('month', ${col}), 'YYYY-MM')`;

export const CATALOG: CatalogSource[] = [
  {
    key: 'cards',
    label: 'Cards do Pipeline',
    view: 'vw_pipeline_cards',
    countLabel: 'Cards',
    fields: [
      { key: 'block_key', label: 'Bloco do pipeline', type: 'enum', role: 'dimension', sql: 'block_key', enumValues: BLOCK_ENUM },
      { key: 'column_name', label: 'Etapa (coluna)', type: 'text', role: 'dimension', sql: 'column_name' },
      { key: 'temperature', label: 'Temperatura', type: 'enum', role: 'dimension', sql: 'temperature', enumValues: TEMPERATURE_ENUM },
      { key: 'priority', label: 'Prioridade', type: 'enum', role: 'dimension', sql: 'priority', enumValues: PRIORITY_ENUM },
      { key: 'technology', label: 'Tecnologia', type: 'text', role: 'dimension', sql: 'technology' },
      { key: 'segmento', label: 'Segmento do cliente', type: 'text', role: 'dimension', sql: 'segmento' },
      { key: 'responsible', label: 'Responsável', type: 'text', role: 'dimension', sql: 'responsible' },
      { key: 'current_status', label: 'Situação atual', type: 'text', role: 'dimension', sql: 'current_status' },
      { key: 'blocked', label: 'Bloqueado', type: 'boolean', role: 'dimension', sql: 'blocked', enumValues: BOOL_ENUM },
      { key: 'client_name', label: 'Cliente', type: 'text', role: 'dimension', sql: 'client_name' },
      { key: 'month_sale', label: 'Mês (venda provável)', type: 'text', role: 'dimension', sql: monthOf('probable_sale_date') },
      { key: 'month_created', label: 'Mês (criação)', type: 'text', role: 'dimension', sql: monthOf('created_at') },
      { key: 'probable_sale_date', label: 'Data provável de venda', type: 'date', role: 'dimension', sql: 'probable_sale_date' },
      { key: 'created_at', label: 'Data de criação', type: 'date', role: 'dimension', sql: 'created_at' },

      { key: 'estimated_value', label: 'Valor estimado', type: 'number', role: 'measure', unit: 'currency', sql: 'estimated_value' },
      { key: 'score_financial', label: 'Score financeiro', type: 'number', role: 'measure', unit: 'count', sql: 'score_financial' },
      { key: 'score_opportunities', label: 'Score oportunidades', type: 'number', role: 'measure', unit: 'count', sql: 'score_opportunities' },
      { key: 'score_conversion', label: 'Score conversão', type: 'number', role: 'measure', unit: 'count', sql: 'score_conversion' },
      { key: 'score_urgency', label: 'Score urgência', type: 'number', role: 'measure', unit: 'count', sql: 'score_urgency' },
      { key: 'score_complexity', label: 'Score complexidade', type: 'number', role: 'measure', unit: 'count', sql: 'score_complexity' },
    ],
  },
  {
    key: 'estimates',
    label: 'Estimativas (Calculadora)',
    view: 'vw_estimates_fact',
    countLabel: 'Estimativas',
    fields: [
      { key: 'type', label: 'Tipo', type: 'enum', role: 'dimension', sql: 'type', enumValues: [{ value: 'rpa', label: 'RPA' }, { value: 'ai', label: 'IA' }] },
      { key: 'cliente', label: 'Cliente', type: 'text', role: 'dimension', sql: 'cliente' },
      { key: 'area', label: 'Área', type: 'text', role: 'dimension', sql: 'area' },
      { key: 'segmento', label: 'Segmento do cliente', type: 'text', role: 'dimension', sql: 'segmento' },
      { key: 'responsavel', label: 'Responsável', type: 'text', role: 'dimension', sql: 'responsavel' },
      { key: 'ativo', label: 'Ativo', type: 'boolean', role: 'dimension', sql: 'ativo', enumValues: BOOL_ENUM },
      { key: 'current_block', label: 'Bloco atual (pipeline)', type: 'enum', role: 'dimension', sql: 'current_block', enumValues: BLOCK_ENUM },
      { key: 'current_stage', label: 'Etapa atual (pipeline)', type: 'text', role: 'dimension', sql: 'current_stage' },
      { key: 'month_saved', label: 'Mês (salvamento)', type: 'text', role: 'dimension', sql: monthOf('saved_at') },
      { key: 'saved_at', label: 'Data de salvamento', type: 'date', role: 'dimension', sql: 'saved_at' },

      // Medidas financeiras CONGELADAS no salvamento (snapshot). Nulas em estimativas antigas
      // ainda não re-salvas. Vêm das colunas snap_* da view vw_estimates_fact.
      { key: 'roi', label: 'ROI (%)', type: 'number', role: 'measure', unit: 'percent', sql: 'snap_roi' },
      { key: 'payback', label: 'Payback (meses)', type: 'number', role: 'measure', unit: 'months', sql: 'snap_payback' },
      { key: 'recorrente_com_margem', label: 'Valor recorrente c/ margem (MRR)', type: 'number', role: 'measure', unit: 'currency', sql: 'snap_recorrente' },
      { key: 'investimento_anual', label: 'Investimento anual', type: 'number', role: 'measure', unit: 'currency', sql: 'snap_investimento_anual' },
      { key: 'retorno_anual', label: 'Retorno anual estimado', type: 'number', role: 'measure', unit: 'currency', sql: 'snap_retorno_anual' },
      { key: 'fte_asis', label: 'FTE atual (como é)', type: 'number', role: 'measure', unit: 'fte', sql: 'snap_fte_asis' },
      { key: 'fte_tobe', label: 'FTE após automação', type: 'number', role: 'measure', unit: 'fte', sql: 'snap_fte_tobe' },
      { key: 'custo_retrabalho', label: 'Custo de retrabalho', type: 'number', role: 'measure', unit: 'currency', sql: 'snap_custo_retrabalho' },

      { key: 'volume_transacoes', label: 'Volume de transações', type: 'number', role: 'measure', unit: 'count', sql: 'volume_transacoes' },
      { key: 'qtd_colaboradores', label: 'Colaboradores envolvidos', type: 'number', role: 'measure', unit: 'count', sql: 'qtd_colaboradores' },
      { key: 'custo_total_mensal', label: 'Custo mensal atual', type: 'number', role: 'measure', unit: 'currency', sql: 'custo_total_mensal' },
      { key: 'custo_implantacao', label: 'Custo de implantação', type: 'number', role: 'measure', unit: 'currency', sql: 'custo_implantacao' },
      { key: 'qtd_etapas', label: 'Qtde de etapas', type: 'number', role: 'measure', unit: 'count', sql: 'qtd_etapas' },
      { key: 'qtd_aplicacoes', label: 'Qtde de aplicações', type: 'number', role: 'measure', unit: 'count', sql: 'qtd_aplicacoes' },
      { key: 'media_dias_mes', label: 'Média de dias/mês', type: 'number', role: 'measure', unit: 'count', sql: 'media_dias_mes' },
      { key: 'carga_horaria_diaria', label: 'Carga horária diária', type: 'number', role: 'measure', unit: 'hours', sql: 'carga_horaria_diaria' },
    ],
  },
  {
    key: 'clients',
    label: 'Clientes',
    view: 'vw_clients',
    countLabel: 'Clientes',
    fields: [
      { key: 'segmento', label: 'Segmento', type: 'text', role: 'dimension', sql: 'segmento' },
      { key: 'is_active', label: 'Ativo', type: 'boolean', role: 'dimension', sql: 'is_active', enumValues: BOOL_ENUM },
      { key: 'client_name', label: 'Cliente', type: 'text', role: 'dimension', sql: 'client_name' },
      { key: 'month_created', label: 'Mês (cadastro)', type: 'text', role: 'dimension', sql: monthOf('created_at') },
      { key: 'created_at', label: 'Data de cadastro', type: 'date', role: 'dimension', sql: 'created_at' },
    ],
  },
  {
    key: 'business_cases',
    label: 'Business Cases',
    view: 'vw_business_cases',
    countLabel: 'Business cases',
    fields: [
      { key: 'client_name', label: 'Cliente', type: 'text', role: 'dimension', sql: 'client_name' },
      { key: 'responsible_name', label: 'Responsável', type: 'text', role: 'dimension', sql: 'responsible_name' },
      { key: 'segmento', label: 'Segmento do cliente', type: 'text', role: 'dimension', sql: 'segmento' },
      { key: 'start_year', label: 'Ano de início', type: 'number', role: 'dimension', sql: 'start_year' },
      { key: 'month_saved', label: 'Mês (salvamento)', type: 'text', role: 'dimension', sql: monthOf('saved_at') },
      { key: 'saved_at', label: 'Data de salvamento', type: 'date', role: 'dimension', sql: 'saved_at' },

      { key: 'wacc', label: 'WACC', type: 'number', role: 'measure', unit: 'percent', sql: 'wacc' },
      { key: 'tax_rate', label: 'Alíquota de imposto', type: 'number', role: 'measure', unit: 'percent', sql: 'tax_rate' },
      { key: 'termination_cost', label: 'Custo de rescisão', type: 'number', role: 'measure', unit: 'currency', sql: 'termination_cost' },
    ],
  },
];

export function getSource(key: string): CatalogSource | undefined {
  return CATALOG.find((s) => s.key === key);
}

export function getField(source: CatalogSource, key: string): CatalogField | undefined {
  return source.fields.find((f) => f.key === key);
}
