import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';
import { CATALOG } from '../analytics/catalog';
import { compile, QueryError, QuerySpec } from '../analytics/queryCompiler';

// Tabela das "explorações" salvas (consultas ad-hoc do Explorador). Mesmo padrão idempotente
// de custom_indicators. A migration versionada também poderia criá-la, mas mantém-se aqui junto
// da rota que a usa, como em outros módulos.
pool.query(`
  CREATE TABLE IF NOT EXISTS analytics_explorations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    config      JSONB NOT NULL,
    shared      BOOLEAN NOT NULL DEFAULT false,
    created_by  UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
`).catch((err) => console.error('[analytics] explorations table init error', err));

function rowToExploration(r: any) {
  return {
    id: r.id,
    name: r.name,
    config: r.config,
    shared: r.shared,
    createdBy: r.created_by,
    createdByName: r.created_by_name ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function canManageExploration(row: any, user?: AuthRequest['user']): boolean {
  if (user?.role === 'admin') return true;
  return !!row.created_by && row.created_by === user?.id;
}

// Camada analítica (BI): catálogo de campos + execução de consultas compiladas em SQL
// parametrizado sobre as views (vw_*). Mesma proteção das demais rotas de dados:
// autenticação + usuário aprovado. Não é mais permissiva que /api/estimates ou
// /api/business-cases, que já devolvem as linhas brutas a usuários aprovados.
const router = Router();
router.use(authenticate, requireApproved);

// GET /api/analytics/catalog — fontes, campos, papéis e valores de enum para a UI montar o builder.
router.get('/catalog', (_req: AuthRequest, res: Response): void => {
  res.json({ sources: CATALOG });
});

// POST /api/analytics/query — compila a AST contra o catálogo e roda a consulta.
router.post('/query', async (req: AuthRequest, res: Response): Promise<void> => {
  let compiled;
  try {
    compiled = compile(req.body as QuerySpec);
  } catch (err) {
    if (err instanceof QueryError) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('[analytics:query:compile]', err);
    res.status(400).json({ error: 'Consulta inválida.' });
    return;
  }

  try {
    const result = await pool.query(compiled.text, compiled.params as unknown[]);
    const mode = req.body?.mode ?? 'aggregate';

    if (mode === 'detail') {
      res.json({ mode, rows: result.rows });
      return;
    }

    // Multi-medida: cada linha tem group_key + m0..mn + count. Devolve values[] na ordem.
    if (mode === 'multi') {
      const measures = Array.isArray(req.body?.measures) ? req.body.measures : [];
      const rows = result.rows.map((r: Record<string, unknown>) => ({
        key: r.group_key ?? null,
        values: measures.map((_: unknown, i: number) => (r[`m${i}`] == null ? 0 : Number(r[`m${i}`]))),
        count: r.count == null ? 0 : Number(r.count),
      }));
      res.json({ mode, rows });
      return;
    }

    // Distribuição (box plot): min/q1/median/q3/max/count por grupo.
    if (mode === 'distribution') {
      const rows = result.rows.map((r: Record<string, unknown>) => ({
        key: r.group_key ?? null,
        min: Number(r.min ?? 0), q1: Number(r.q1 ?? 0), median: Number(r.median ?? 0),
        q3: Number(r.q3 ?? 0), max: Number(r.max ?? 0), count: Number(r.count ?? 0),
      }));
      res.json({ mode, rows });
      return;
    }

    // Agregação: normaliza os números (Postgres devolve float8 como string via node-pg).
    const rows = result.rows.map((r: { group_key?: unknown; group_key2?: unknown; value: unknown; count: unknown }) => ({
      key: 'group_key' in r ? r.group_key : null,
      ...('group_key2' in r ? { key2: r.group_key2 } : {}),
      value: r.value == null ? 0 : Number(r.value),
      count: r.count == null ? 0 : Number(r.count),
    }));
    res.json({ mode, rows });
  } catch (err) {
    console.error('[analytics:query:exec]', err);
    res.status(500).json({ error: 'Erro ao executar a consulta analítica.' });
  }
});

// ── Explorações salvas ────────────────────────────────────────────────────────────────────

// GET — explorações do próprio usuário + as compartilhadas.
router.get('/explorations', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT ex.*, u.name AS created_by_name
       FROM analytics_explorations ex
       LEFT JOIN users u ON u.id = ex.created_by
       WHERE ex.created_by = $1 OR ex.shared = true
       ORDER BY ex.updated_at DESC`,
      [req.user?.id]
    );
    res.json(result.rows.map(rowToExploration));
  } catch (err) {
    console.error('[analytics:explorations:get]', err);
    res.status(500).json({ error: 'Erro ao buscar explorações' });
  }
});

// POST — cria uma exploração (privada por padrão).
router.post('/explorations', async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, config, shared = false } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: 'Nome é obrigatório.' }); return; }
  if (!config || typeof config !== 'object') { res.status(400).json({ error: 'Configuração inválida.' }); return; }
  try {
    const result = await pool.query(
      `INSERT INTO analytics_explorations (name, config, shared, created_by)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [name.trim(), JSON.stringify(config), !!shared, req.user?.id]
    );
    res.status(201).json(rowToExploration(result.rows[0]));
  } catch (err) {
    console.error('[analytics:explorations:post]', err);
    res.status(500).json({ error: 'Erro ao salvar exploração' });
  }
});

// PUT — atualiza (criador ou admin).
router.put('/explorations/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const { name, config, shared } = req.body;
  try {
    const existing = await pool.query('SELECT * FROM analytics_explorations WHERE id = $1', [id]);
    if (existing.rows.length === 0) { res.status(404).json({ error: 'Exploração não encontrada.' }); return; }
    if (!canManageExploration(existing.rows[0], req.user)) {
      res.status(403).json({ error: 'Você só pode editar explorações criadas por você.' });
      return;
    }
    const r = existing.rows[0];
    const result = await pool.query(
      `UPDATE analytics_explorations SET name = $1, config = $2, shared = $3, updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [name?.trim() ?? r.name, config ? JSON.stringify(config) : r.config, shared !== undefined ? !!shared : r.shared, id]
    );
    res.json(rowToExploration(result.rows[0]));
  } catch (err) {
    console.error('[analytics:explorations:put]', err);
    res.status(500).json({ error: 'Erro ao atualizar exploração' });
  }
});

// DELETE — remove (criador ou admin).
router.delete('/explorations/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const existing = await pool.query('SELECT * FROM analytics_explorations WHERE id = $1', [id]);
    if (existing.rows.length === 0) { res.status(404).json({ error: 'Exploração não encontrada.' }); return; }
    if (!canManageExploration(existing.rows[0], req.user)) {
      res.status(403).json({ error: 'Você só pode excluir explorações criadas por você.' });
      return;
    }
    await pool.query('DELETE FROM analytics_explorations WHERE id = $1', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[analytics:explorations:delete]', err);
    res.status(500).json({ error: 'Erro ao excluir exploração' });
  }
});

export default router;
