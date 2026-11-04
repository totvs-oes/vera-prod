import type { TokenScope } from '@/types/presentation';

// Catálogo de tokens: a lista (whitelist) do que o admin pode inserir numa apresentação e que é
// preenchido automaticamente. Tokens de "proposta/bc" resolvem do dado já montado (client-side);
// os de "estimativa" são por item (loop); "app.*" (dados de BI) são adicionados em runtime a partir
// do catálogo de analytics. Cada entrada: key completa `{{escopo.campo}}`, rótulo e escopo.

export interface TokenDef {
  key: string;     // ex.: "proposta.clientName"
  token: string;   // ex.: "{{proposta.clientName}}"
  label: string;
  scope: TokenScope;
  // true = só faz sentido dentro de uma tabela/loop por estimativa
  loopOnly?: boolean;
}

function def(scope: TokenScope, field: string, label: string, loopOnly = false): TokenDef {
  const key = `${scope}.${field}`;
  return { key, token: `{{${key}}}`, label, scope, loopOnly };
}

// Tokens nativos (proposta / estimativa / análise técnica / business case).
export const BASE_TOKENS: TokenDef[] = [
  // Proposta
  def('proposta', 'clientName', 'Cliente'),
  def('proposta', 'titulo', 'Título da proposta'),
  def('proposta', 'responsavel', 'Responsável'),
  def('proposta', 'dataGeracao', 'Data de geração'),
  def('proposta', 'validadeDias', 'Validade (dias)'),
  def('proposta', 'totalProcessos', 'Qtde de automações'),
  def('proposta', 'totalHoras', 'Total de horas'),
  def('proposta', 'totalROI', 'ROI anual total'),
  def('proposta', 'totalInvestimento', 'Investimento total'),
  def('proposta', 'totalSetup', 'Setup total'),
  def('proposta', 'totalRecorrente', 'Recorrente mensal total'),
  def('proposta', 'fteAsIs', 'FTE As-Is (total)'),
  def('proposta', 'fteToBe', 'FTE To-Be (total)'),
  def('proposta', 'custoRetrabalho', 'Custo de retrabalho (total)'),
  def('proposta', 'introducao', 'Introdução'),
  def('proposta', 'condicoesComerciais', 'Condições comerciais'),
  def('proposta', 'premissasAdicionais', 'Premissas adicionais'),
  // Estimativa (loop)
  def('estimativa', 'nome', 'Nome do agente', true),
  def('estimativa', 'tipo', 'Tipo (RPA/IA)', true),
  def('estimativa', 'area', 'Área', true),
  def('estimativa', 'viabilidade', 'Viabilidade', true),
  def('estimativa', 'horas', 'Horas', true),
  def('estimativa', 'roi', 'ROI anual', true),
  def('estimativa', 'payback', 'Payback', true),
  def('estimativa', 'investimento', 'Investimento', true),
  def('estimativa', 'setup', 'Setup', true),
  def('estimativa', 'recorrente', 'Recorrente/mês', true),
  def('estimativa', 'sistemas', 'Sistemas', true),
  // Análise técnica (do agente de IA)
  def('analiseTecnica', 'veredito', 'Veredito', true),
  def('analiseTecnica', 'score', 'Score', true),
  def('analiseTecnica', 'esforcoHoras', 'Esforço (h)', true),
  def('analiseTecnica', 'senioridade', 'Senioridade', true),
  // Business Case
  def('bc', 'npv3', 'VPL 3 anos'),
  def('bc', 'npv5', 'VPL 5 anos'),
  def('bc', 'npv7', 'VPL 7 anos'),
  def('bc', 'irr', 'TIR anual'),
  def('bc', 'payback', 'Payback (meses)'),
  def('bc', 'economiaTotal', 'Economia total'),
];

// Loops disponíveis para blocos de tabela.
export const LOOP_SOURCES = [{ key: 'estimativas', label: 'Por automação (estimativa)' }];

// Rótulos amigáveis dos escopos ("telas") para os seletores de inserção de dado.
export const SCOPE_LABELS: Record<TokenScope, string> = {
  proposta: 'Proposta',
  estimativa: 'Por automação',
  analiseTecnica: 'Análise técnica',
  bc: 'Business Case',
  app: 'App (BI)',
};

// Ordem de exibição dos escopos que têm tokens nativos no catálogo.
export const SCOPE_ORDER: TokenScope[] = ['proposta', 'estimativa', 'analiseTecnica', 'bc'];

// Tokens de um escopo específico (para o seletor "Campo").
export function tokensByScope(scope: TokenScope): TokenDef[] {
  return BASE_TOKENS.filter((t) => t.scope === scope);
}
