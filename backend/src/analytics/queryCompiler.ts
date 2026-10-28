// Compilador de consulta da camada analítica. Recebe uma AST validada contra o catálogo e
// devolve SQL PARAMETRIZADO. Regras de ouro:
//  - Todo nome de campo vindo do cliente é resolvido para uma expressão do catálogo (whitelist).
//    Nunca se interpola texto do usuário na string SQL.
//  - Todo valor de filtro vai por parâmetro ($n).
//  - Operadores vêm de um conjunto fixo; tipo do campo limita quais operadores valem.
// Em qualquer violação, lança QueryError (o endpoint responde 400) — jamais gera SQL duvidoso.

import { CatalogField, CatalogSource, getField, getSource } from './catalog';

export class QueryError extends Error {}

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
  aggregation?: Aggregation;      // default 'count'
  measure?: string | null;        // obrigatório p/ sum/avg/min/max; ignorado em count
  measures?: { field: string; agg: Aggregation }[]; // modo 'multi': várias medidas por grupo
  groupBy?: string | null;        // key de uma dimensão
  groupBy2?: string | null;       // segunda dimensão (pivot/matriz) — só no modo aggregate
  filters?: FilterSpec[];
  // 'multi' = várias medidas por grupo (bolha/paralelas/slope); 'distribution' = percentis de
  // uma medida por grupo (box plot).
  mode?: 'aggregate' | 'detail' | 'multi' | 'distribution';
  detailFields?: string[];        // quais colunas trazer no drill-down (detail)
  limit?: number;                 // teto de linhas (detail: linhas; aggregate: grupos)
}

export interface CompiledQuery {
  text: string;
  params: unknown[];
}

const NUMERIC_OR_DATE_OPS: FilterOp[] = ['eq', 'neq', 'in', 'nin', 'gt', 'gte', 'lt', 'lte', 'between', 'is_null', 'not_null'];
const TEXT_OPS: FilterOp[] = ['eq', 'neq', 'in', 'nin', 'contains', 'is_null', 'not_null'];
const BOOL_ENUM_OPS: FilterOp[] = ['eq', 'neq', 'in', 'nin', 'is_null', 'not_null'];

function allowedOpsFor(field: CatalogField): FilterOp[] {
  if (field.type === 'number' || field.type === 'date') return NUMERIC_OR_DATE_OPS;
  if (field.type === 'boolean' || field.type === 'enum') return BOOL_ENUM_OPS;
  return TEXT_OPS; // text
}

// Converte o valor cru do boolean (strings 'true'/'false' vindas do seletor) num boolean real.
function coerceBool(v: unknown): boolean {
  return v === true || v === 'true' || v === 1 || v === '1';
}

// Monta a cláusula de um filtro, adicionando parâmetros ao array `params` e devolvendo o SQL.
function buildFilter(field: CatalogField, op: FilterOp, value: unknown, params: unknown[]): string {
  const expr = field.sql;
  const ph = () => `$${params.length + 1}`; // placeholder do PRÓXIMO parâmetro

  switch (op) {
    case 'is_null': return `${expr} IS NULL`;
    case 'not_null': return `${expr} IS NOT NULL`;
    case 'eq':
    case 'neq': {
      const sign = op === 'eq' ? '=' : '<>';
      const v = field.type === 'boolean' ? coerceBool(value) : value;
      const p = ph(); params.push(v);
      return `${expr} ${sign} ${p}`;
    }
    case 'in':
    case 'nin': {
      if (!Array.isArray(value) || value.length === 0) throw new QueryError(`Filtro "${field.key}" (${op}) exige uma lista não vazia.`);
      const arr = field.type === 'boolean' ? value.map(coerceBool) : value;
      const p = ph(); params.push(arr);
      return op === 'in' ? `${expr} = ANY(${p})` : `NOT (${expr} = ANY(${p}))`;
    }
    case 'gt': case 'gte': case 'lt': case 'lte': {
      const sign = op === 'gt' ? '>' : op === 'gte' ? '>=' : op === 'lt' ? '<' : '<=';
      const p = ph(); params.push(value);
      return `${expr} ${sign} ${p}`;
    }
    case 'between': {
      if (!Array.isArray(value) || value.length !== 2) throw new QueryError(`Filtro "${field.key}" (between) exige [min, max].`);
      const p1 = `$${params.length + 1}`; params.push(value[0]);
      const p2 = `$${params.length + 1}`; params.push(value[1]);
      return `${expr} BETWEEN ${p1} AND ${p2}`;
    }
    case 'contains': {
      const p = ph(); params.push(`%${String(value ?? '')}%`);
      return `${expr} ILIKE ${p}`;
    }
    default:
      throw new QueryError(`Operador inválido: ${op}`);
  }
}

function buildWhere(source: CatalogSource, filters: FilterSpec[], params: unknown[]): string {
  const clauses: string[] = [];
  for (const f of filters) {
    const field = getField(source, f.field);
    if (!field) throw new QueryError(`Campo de filtro desconhecido: "${f.field}".`);
    if (!allowedOpsFor(field).includes(f.op)) {
      throw new QueryError(`Operador "${f.op}" não vale para o campo "${f.field}" (${field.type}).`);
    }
    clauses.push(buildFilter(field, f.op, f.value, params));
  }
  return clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
}

function clampLimit(limit: number | undefined, fallback: number, max: number): number {
  const n = Number.isFinite(limit) ? Math.floor(limit as number) : fallback;
  return Math.max(1, Math.min(n, max));
}

export function compile(spec: QuerySpec): CompiledQuery {
  const source = getSource(spec.source);
  if (!source) throw new QueryError(`Fonte de dados desconhecida: "${spec.source}".`);

  const params: unknown[] = [];
  const where = buildWhere(source, spec.filters ?? [], params);
  const mode = spec.mode ?? 'aggregate';

  // Cast numérico TOLERANTE a texto: várias colunas são salvas como string (ex.: qtd_etapas),
  // e SUM/AVG numa coluna text explode. Converte via text e só aceita o que casa com um número
  // (inteiro/decimal, opcionalmente negativo); o resto vira NULL (ignorado pelas agregações).
  // Nunca é texto do usuário — sempre a expressão do catálogo.
  const numeric = (sql: string): string =>
    `(CASE WHEN (${sql})::text ~ '^-?[0-9]+(\\.[0-9]+)?$' THEN (${sql})::text::numeric ELSE NULL END)`;

  // Expressão SQL de uma medida sob uma agregação (count ignora o campo → COUNT(*)).
  const measureExpr = (field: string, agg: Aggregation): string => {
    if (agg === 'count') return 'COUNT(*)::float8';
    const m = getField(source, field);
    if (!m) throw new QueryError(`Campo de medida desconhecido: "${field}".`);
    if (m.role !== 'measure') throw new QueryError(`"${field}" não é um campo numérico agregável.`);
    return `${agg.toUpperCase()}(${numeric(m.sql)})::float8`;
  };
  const requireDim = (key: string | null | undefined, ctx: string) => {
    if (!key) throw new QueryError(`${ctx} exige uma dimensão (groupBy).`);
    const d = getField(source, key);
    if (!d) throw new QueryError(`Dimensão desconhecida: "${key}".`);
    if (d.role !== 'dimension') throw new QueryError(`"${key}" não é uma dimensão agrupável.`);
    return d;
  };

  // ── Multi-medida: várias medidas por grupo (bolha / coordenadas paralelas / slope) ─────────
  if (mode === 'multi') {
    const dim = requireDim(spec.groupBy, 'O modo multi');
    const ms = spec.measures ?? [];
    if (ms.length === 0) throw new QueryError('O modo multi exige ao menos uma medida.');
    const cols = ms.map((m, i) => `${measureExpr(m.field, m.agg)} AS m${i}`);
    const limit = clampLimit(spec.limit, 100, 1000);
    const text =
      `SELECT ${dim.sql} AS group_key, ${cols.join(', ')}, COUNT(*)::float8 AS count ` +
      `FROM ${source.view} ${where} ` +
      `GROUP BY ${dim.sql} ORDER BY m0 DESC NULLS LAST LIMIT ${limit}`;
    return { text, params };
  }

  // ── Distribuição: percentis de uma medida por grupo (box plot) ─────────────────────────────
  if (mode === 'distribution') {
    const dim = requireDim(spec.groupBy, 'O modo distribution');
    if (!spec.measure) throw new QueryError('O box plot exige um campo (measure).');
    const m = getField(source, spec.measure);
    if (!m) throw new QueryError(`Campo de medida desconhecido: "${spec.measure}".`);
    if (m.role !== 'measure') throw new QueryError(`"${spec.measure}" não é um campo numérico.`);
    const x = numeric(m.sql);
    const limit = clampLimit(spec.limit, 100, 1000);
    const text =
      `SELECT ${dim.sql} AS group_key, ` +
      `MIN(${x}) AS min, ` +
      `percentile_cont(0.25) WITHIN GROUP (ORDER BY ${x}) AS q1, ` +
      `percentile_cont(0.5) WITHIN GROUP (ORDER BY ${x}) AS median, ` +
      `percentile_cont(0.75) WITHIN GROUP (ORDER BY ${x}) AS q3, ` +
      `MAX(${x}) AS max, COUNT(${x})::float8 AS count ` +
      `FROM ${source.view} ${where} ` +
      `GROUP BY ${dim.sql} ORDER BY count DESC NULLS LAST LIMIT ${limit}`;
    return { text, params };
  }

  // ── Drill-down: linhas brutas por trás de um número ───────────────────────────────────────
  if (mode === 'detail') {
    const keys = spec.detailFields?.length
      ? spec.detailFields
      : source.fields.filter((f) => f.role === 'dimension').slice(0, 6).map((f) => f.key);
    const cols = keys.map((k) => {
      const field = getField(source, k);
      if (!field) throw new QueryError(`Campo desconhecido no detalhe: "${k}".`);
      return `${field.sql} AS "${field.key}"`;
    });
    const limit = clampLimit(spec.limit, 500, 5000);
    const text = `SELECT ${cols.join(', ')} FROM ${source.view} ${where} LIMIT ${limit}`;
    return { text, params };
  }

  // ── Agregação ─────────────────────────────────────────────────────────────────────────────
  const agg = spec.aggregation ?? 'count';
  let valueExpr: string;
  if (agg === 'count') {
    valueExpr = 'COUNT(*)::float8';
  } else {
    if (!spec.measure) throw new QueryError(`A agregação "${agg}" exige um campo (measure).`);
    const measure = getField(source, spec.measure);
    if (!measure) throw new QueryError(`Campo de medida desconhecido: "${spec.measure}".`);
    if (measure.role !== 'measure') throw new QueryError(`"${spec.measure}" não é um campo numérico agregável.`);
    const fn = agg.toUpperCase();
    valueExpr = `${fn}(${numeric(measure.sql)})::float8`;
  }

  if (spec.groupBy) {
    const dim = getField(source, spec.groupBy);
    if (!dim) throw new QueryError(`Dimensão de agrupamento desconhecida: "${spec.groupBy}".`);
    if (dim.role !== 'dimension') throw new QueryError(`"${spec.groupBy}" não é uma dimensão agrupável.`);

    // Pivot/matriz: segunda dimensão.
    if (spec.groupBy2) {
      const dim2 = getField(source, spec.groupBy2);
      if (!dim2) throw new QueryError(`Dimensão de pivot desconhecida: "${spec.groupBy2}".`);
      if (dim2.role !== 'dimension') throw new QueryError(`"${spec.groupBy2}" não é uma dimensão agrupável.`);
      if (spec.groupBy2 === spec.groupBy) throw new QueryError('As duas dimensões do pivot não podem ser iguais.');
      const limit = clampLimit(spec.limit, 2000, 10000);
      const text =
        `SELECT ${dim.sql} AS group_key, ${dim2.sql} AS group_key2, ${valueExpr} AS value, COUNT(*)::float8 AS count ` +
        `FROM ${source.view} ${where} ` +
        `GROUP BY ${dim.sql}, ${dim2.sql} ORDER BY value DESC NULLS LAST LIMIT ${limit}`;
      return { text, params };
    }

    const limit = clampLimit(spec.limit, 100, 1000);
    const text =
      `SELECT ${dim.sql} AS group_key, ${valueExpr} AS value, COUNT(*)::float8 AS count ` +
      `FROM ${source.view} ${where} ` +
      `GROUP BY ${dim.sql} ORDER BY value DESC NULLS LAST LIMIT ${limit}`;
    return { text, params };
  }

  // Número único (sem agrupamento).
  const text = `SELECT ${valueExpr} AS value, COUNT(*)::float8 AS count FROM ${source.view} ${where}`;
  return { text, params };
}
