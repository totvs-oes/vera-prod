// Tipos da camada analítica (BI). Espelham o catálogo e a AST de consulta do backend
// (backend/src/analytics/catalog.ts e queryCompiler.ts). O catálogo é buscado do servidor em
// runtime (GET /api/analytics/catalog) — a UI é montada a partir dele, não de enums fixos.

export type FieldType = 'number' | 'text' | 'date' | 'boolean' | 'enum';
export type FieldRole = 'dimension' | 'measure';
export type FieldUnit = 'currency' | 'percent' | 'months' | 'fte' | 'hours' | 'count' | null;

export interface CatalogEnumValue {
  value: string;
  label: string;
}

export interface CatalogField {
  key: string;
  label: string;
  type: FieldType;
  role: FieldRole;
  unit?: FieldUnit;
  enumValues?: CatalogEnumValue[];
}

export interface CatalogSource {
  key: string;
  label: string;
  view: string;
  countLabel: string;
  fields: CatalogField[];
}

export interface AnalyticsCatalog {
  sources: CatalogSource[];
}

export type FilterOp =
  | 'eq' | 'neq' | 'in' | 'nin'
  | 'gt' | 'gte' | 'lt' | 'lte'
  | 'between' | 'contains' | 'is_null' | 'not_null';

export type Aggregation = 'count' | 'sum' | 'avg' | 'min' | 'max';

export interface FilterSpec {
  field: string;
  op: FilterOp;
  value?: unknown;
}

export interface QuerySpec {
  source: string;
  aggregation?: Aggregation;
  measure?: string | null;
  measures?: { field: string; agg: Aggregation }[]; // modo 'multi' (bolha/paralelas/slope)
  groupBy?: string | null;
  groupBy2?: string | null; // segunda dimensão (pivot/matriz), só no modo aggregate
  filters?: FilterSpec[];
  mode?: 'aggregate' | 'detail' | 'multi' | 'distribution';
  detailFields?: string[];
  limit?: number;
}

export interface AggregateRow {
  key: unknown;
  key2?: unknown; // presente quando a consulta tem groupBy2 (pivot)
  value: number;
  count: number;
}

export interface MultiRow {
  key: unknown;
  values: number[]; // uma por medida, na ordem de QuerySpec.measures
  count: number;
}

export interface DistributionRow {
  key: unknown;
  min: number; q1: number; median: number; q3: number; max: number; count: number;
}

// Uma exploração salva (consulta ad-hoc do Explorador de Dados).
export interface Exploration {
  id: string;
  name: string;
  config: QuerySpec;
  shared: boolean;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AggregateResult {
  mode: 'aggregate';
  rows: AggregateRow[];
}

export interface DetailResult {
  mode: 'detail';
  rows: Record<string, unknown>[];
}

export interface MultiResult {
  mode: 'multi';
  rows: MultiRow[];
}

export interface DistributionResult {
  mode: 'distribution';
  rows: DistributionRow[];
}

export type QueryResult = AggregateResult | DetailResult | MultiResult | DistributionResult;

// Rótulos amigáveis dos operadores, por tipo de campo (a UI mostra só os que valem).
export const OP_LABELS: Record<FilterOp, string> = {
  eq: 'igual a',
  neq: 'diferente de',
  in: 'é um de',
  nin: 'não é um de',
  gt: 'maior que',
  gte: 'maior ou igual a',
  lt: 'menor que',
  lte: 'menor ou igual a',
  between: 'entre',
  contains: 'contém',
  is_null: 'está vazio',
  not_null: 'não está vazio',
};

export function opsForType(type: FieldType): FilterOp[] {
  if (type === 'number' || type === 'date') return ['eq', 'neq', 'in', 'nin', 'gt', 'gte', 'lt', 'lte', 'between', 'is_null', 'not_null'];
  if (type === 'boolean' || type === 'enum') return ['eq', 'neq', 'in', 'nin', 'is_null', 'not_null'];
  return ['eq', 'neq', 'in', 'nin', 'contains', 'is_null', 'not_null'];
}
