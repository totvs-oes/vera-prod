import { Response, NextFunction } from 'express';
import { Router } from '../utils/asyncRouter';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';
import { hasScreenPermission } from '../utils/permissions';

const router = Router();
router.use(authenticate, requireApproved);
// Acesso ao módulo de apresentações pela permissão de tela (admin faz bypass).
router.use(async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  if (req.user?.role === 'admin') { next(); return; }
  if (req.user && await hasScreenPermission(req.user.id, 'apresentacoes', 'canRead')) { next(); return; }
  res.status(403).json({ error: 'Sem permissão para apresentações.' });
});

// Templates do Montador de Apresentações (deck web parametrizável). Mesmo padrão idempotente de
// custom_indicators / analytics_explorations: tabela criada no boot, config como JSONB.
pool.query(`
  CREATE TABLE IF NOT EXISTS presentation_templates (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    config      JSONB NOT NULL,
    shared      BOOLEAN NOT NULL DEFAULT false,
    created_by  UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
`).catch((err) => console.error('[presentations] table init error', err));

function rowToTemplate(r: any) {
  return {
    id: r.id,
    name: r.name,
    // config guarda { slides, accent, font, footer }
    slides: r.config?.slides ?? [],
    accent: r.config?.accent ?? null,
    font: r.config?.font ?? null,
    footer: r.config?.footer ?? null,
    shared: r.shared,
    createdBy: r.created_by,
    createdByName: r.created_by_name ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function canManage(row: any, user?: AuthRequest['user']): boolean {
  if (user?.role === 'admin') return true;
  return !!row.created_by && row.created_by === user?.id;
}

// GET — templates do próprio usuário + compartilhados.
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT pt.*, u.name AS created_by_name
       FROM presentation_templates pt
       LEFT JOIN users u ON u.id = pt.created_by
       WHERE pt.created_by = $1 OR pt.shared = true
       ORDER BY pt.updated_at DESC`,
      [req.user?.id]
    );
    res.json(result.rows.map(rowToTemplate));
  } catch (err) {
    console.error('[presentations:get]', err);
    res.status(500).json({ error: 'Erro ao buscar apresentações' });
  }
});

// POST — cria um template.
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, slides, accent = null, font = null, footer = null, shared = false } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: 'Nome é obrigatório.' }); return; }
  if (!Array.isArray(slides)) { res.status(400).json({ error: 'Slides inválidos.' }); return; }
  try {
    const result = await pool.query(
      `INSERT INTO presentation_templates (name, config, shared, created_by)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [name.trim(), JSON.stringify({ slides, accent, font, footer }), !!shared, req.user?.id]
    );
    res.status(201).json(rowToTemplate(result.rows[0]));
  } catch (err) {
    console.error('[presentations:post]', err);
    res.status(500).json({ error: 'Erro ao criar apresentação' });
  }
});

// PUT — atualiza (criador ou admin).
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const { name, slides, accent, font, footer, shared } = req.body;
  try {
    const existing = await pool.query('SELECT * FROM presentation_templates WHERE id = $1', [id]);
    if (existing.rows.length === 0) { res.status(404).json({ error: 'Apresentação não encontrada.' }); return; }
    const r = existing.rows[0];
    if (!canManage(r, req.user)) { res.status(403).json({ error: 'Você só pode editar apresentações criadas por você.' }); return; }
    const config = Array.isArray(slides)
      ? {
          slides,
          accent: accent !== undefined ? accent : (r.config?.accent ?? null),
          font: font !== undefined ? font : (r.config?.font ?? null),
          footer: footer !== undefined ? footer : (r.config?.footer ?? null),
        }
      : r.config;
    const result = await pool.query(
      `UPDATE presentation_templates SET name = $1, config = $2, shared = $3, updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [name?.trim() ?? r.name, JSON.stringify(config), shared !== undefined ? !!shared : r.shared, id]
    );
    res.json(rowToTemplate(result.rows[0]));
  } catch (err) {
    console.error('[presentations:put]', err);
    res.status(500).json({ error: 'Erro ao atualizar apresentação' });
  }
});

// DELETE — remove (criador ou admin).
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const existing = await pool.query('SELECT * FROM presentation_templates WHERE id = $1', [id]);
    if (existing.rows.length === 0) { res.status(404).json({ error: 'Apresentação não encontrada.' }); return; }
    if (!canManage(existing.rows[0], req.user)) { res.status(403).json({ error: 'Você só pode excluir apresentações criadas por você.' }); return; }
    await pool.query('DELETE FROM presentation_templates WHERE id = $1', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[presentations:delete]', err);
    res.status(500).json({ error: 'Erro ao excluir apresentação' });
  }
});

export default router;
