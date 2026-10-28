import { pool } from '../db';

// Runner de migrations versionadas. Dá ordem e autoridade ao schema que antes era ajustado
// de forma ad-hoc com `CREATE/ALTER ... IF NOT EXISTS` espalhado nos módulos de rota.
//
// Decisão de implementação: cada migration é uma string SQL embutida aqui (não um arquivo .sql
// solto em disco). Motivo — o backend é compilado com tsc para dist/ e roda tanto em servidor
// quanto potencialmente em serverless; ler arquivos .sql irmãos em runtime é frágil nesses
// ambientes. Strings embutidas são empacotadas pelo build e sempre sobem junto. A ordenação e o
// rastreio em `schema_migrations` entregam o mesmo que uma pasta NNNN_*.sql: cada migration roda
// uma única vez, na ordem, e fica registrada.
//
// Toda migration precisa ser IDEMPOTENTE e ADITIVA (sem DROP de coluna/tabela, sem reescrever
// dados fora de linhas nulas) — o runner roda no boot, contra o banco real.

interface Migration {
  id: string;
  sql: string;
}

const migrations: Migration[] = [
  {
    // FK confiável de cliente no business case (antes só havia client_name em texto livre).
    id: '001_business_cases_client_id',
    sql: `ALTER TABLE business_cases ADD COLUMN IF NOT EXISTS client_id BIGINT;`,
  },
  {
    // Star schema para a camada analítica: encapsula os joins e o mapa card->coluna->bloco,
    // que hoje são refeitos em JS no navegador. CREATE OR REPLACE mantém idempotente.
    id: '002_analytics_views',
    sql: `
      CREATE OR REPLACE VIEW vw_clients AS
        SELECT cl.client_id,
               cl.client_name,
               cl.client_code,
               cl.cnpj,
               cl.nome_fantasia,
               cl.segmento,
               cl.is_active,
               cl.created_at
        FROM clients cl;

      -- Card já com o bloco resolvido (card -> column_id -> pipeline_columns.block_key) e com
      -- nome_fantasia/segmento do cliente (que vivem em clients, não no card).
      CREATE OR REPLACE VIEW vw_pipeline_cards AS
        SELECT pc.*,
               col.name       AS column_name,
               col.block_key  AS block_key,
               cl.nome_fantasia,
               cl.segmento
        FROM pipeline_cards pc
        LEFT JOIN pipeline_columns col ON col.id = pc.column_id
        LEFT JOIN clients cl           ON cl.client_id = pc.client_id;

      -- Estimativa + client_id confiável + etapa/bloco do card MAIS RECENTE do cliente.
      -- Reproduz em SQL o join "estimativa -> card mais recente por client_id" que hoje é feito
      -- em JS (custom-indicator-engine.ts) e no relatório de estimativas por cliente.
      CREATE OR REPLACE VIEW vw_estimates_fact AS
        SELECT e.*,
               lc.column_id   AS current_column_id,
               lc.column_name AS current_stage,
               lc.block_key   AS current_block
        FROM estimates e
        LEFT JOIN LATERAL (
          SELECT vpc.column_id, vpc.column_name, vpc.block_key
          FROM vw_pipeline_cards vpc
          WHERE vpc.client_id = e.client_id
          ORDER BY vpc.updated_at DESC NULLS LAST
          LIMIT 1
        ) lc ON TRUE;

      CREATE OR REPLACE VIEW vw_business_cases AS
        SELECT bc.*,
               cl.segmento,
               cl.nome_fantasia
        FROM business_cases bc
        LEFT JOIN clients cl ON cl.client_id = bc.client_id;
    `,
  },
  {
    // Backfill do client_id dos business cases antigos por nome exato (case-insensitive),
    // SÓ para linhas ainda nulas e SÓ quando o nome casa com exatamente UM cliente ativo
    // (mesma regra conservadora do backfill de estimativas). Não cria clientes nem toca em
    // linhas já vinculadas — seguro para rodar no boot.
    id: '003_backfill_business_cases_client_id',
    sql: `
      WITH matches AS (
        SELECT bc.id            AS bc_id,
               MIN(c.client_id) AS client_id,
               COUNT(*)         AS n
        FROM business_cases bc
        JOIN clients c
          ON LOWER(TRIM(c.client_name)) = LOWER(TRIM(bc.client_name))
         AND c.is_active = true
        WHERE bc.client_id IS NULL
          AND COALESCE(TRIM(bc.client_name), '') <> ''
        GROUP BY bc.id
      )
      UPDATE business_cases bc
      SET client_id = m.client_id
      FROM matches m
      WHERE bc.id = m.bc_id AND m.n = 1;
    `,
  },
  {
    // Fase 2 — métricas financeiras congeladas no salvamento. ROI/payback/FTE/MRR etc. deixam
    // de ser recalculados a cada leitura: a calculadora (frontend) grava o snapshot no save e a
    // camada analítica lê o valor armazenado (auditável, estável no tempo). Aditiva/idempotente.
    id: '004_estimates_metrics_snapshot',
    sql: `ALTER TABLE estimates ADD COLUMN IF NOT EXISTS metrics_snapshot JSONB;`,
  },
  {
    // Recria vw_estimates_fact expondo as medidas congeladas do snapshot como colunas numéricas
    // (só as chaves garantidamente numéricas). Linhas sem snapshot (estimativas antigas ainda
    // não re-salvas) ficam com essas medidas nulas.
    id: '005_estimates_fact_snapshot_measures',
    sql: `
      -- DROP + CREATE (não CREATE OR REPLACE): a view 002 foi criada antes da coluna
      -- metrics_snapshot existir, então agora o e.* mudaria a ordem/nome das colunas e o
      -- Postgres recusa um REPLACE. Ninguém depende desta view, então o DROP é seguro.
      DROP VIEW IF EXISTS vw_estimates_fact;
      CREATE VIEW vw_estimates_fact AS
        SELECT e.*,
               (e.metrics_snapshot->>'roi')::float8                 AS snap_roi,
               (e.metrics_snapshot->>'payback')::float8             AS snap_payback,
               (e.metrics_snapshot->>'fteAsIs')::float8             AS snap_fte_asis,
               (e.metrics_snapshot->>'fteToBe')::float8             AS snap_fte_tobe,
               (e.metrics_snapshot->>'retornoAnual')::float8        AS snap_retorno_anual,
               (e.metrics_snapshot->>'investimentoAnual')::float8   AS snap_investimento_anual,
               (e.metrics_snapshot->>'recorrenteComMargem')::float8 AS snap_recorrente,
               (e.metrics_snapshot->>'custoRetrabalho')::float8     AS snap_custo_retrabalho,
               cl.segmento      AS segmento,
               cl.nome_fantasia AS nome_fantasia,
               lc.column_id   AS current_column_id,
               lc.column_name AS current_stage,
               lc.block_key   AS current_block
        FROM estimates e
        LEFT JOIN clients cl ON cl.client_id = e.client_id
        LEFT JOIN LATERAL (
          SELECT vpc.column_id, vpc.column_name, vpc.block_key
          FROM vw_pipeline_cards vpc
          WHERE vpc.client_id = e.client_id
          ORDER BY vpc.updated_at DESC NULLS LAST
          LIMIT 1
        ) lc ON TRUE;
    `,
  },
];

let started = false;

// Roda as migrations pendentes, em ordem, cada uma numa transação, registrando em
// schema_migrations. Chamado uma vez no boot. Falha de uma migration não derruba o processo —
// apenas loga; as já aplicadas permanecem aplicadas.
export async function runMigrations(): Promise<void> {
  if (started) return;
  started = true;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id          TEXT PRIMARY KEY,
      applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const applied = await pool.query('SELECT id FROM schema_migrations');
  const done = new Set<string>(applied.rows.map((r: { id: string }) => r.id));

  for (const m of migrations) {
    if (done.has(m.id)) continue;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(m.sql);
      await client.query('INSERT INTO schema_migrations (id) VALUES ($1)', [m.id]);
      await client.query('COMMIT');
      console.log(`[migrations] aplicada: ${m.id}`);
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error(`[migrations] FALHOU: ${m.id}`, err);
    } finally {
      client.release();
    }
  }
}
