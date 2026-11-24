import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireApproved);

// Garante que a tabela existe (mesmo padrão usado em client_analysis_comments). O ALTER
// separado cobre bancos onde a tabela já existia antes do campo `shared` — Postgres aceita
// ADD COLUMN IF NOT EXISTS, então é seguro rodar sempre, sem sistema de migração.
pool.query(`
  CREATE TABLE IF NOT EXISTS custom_indicators (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    icon        TEXT NOT NULL,
    color       TEXT NOT NULL,
    config      JSONB NOT NULL,
    position    INT NOT NULL DEFAULT 0,
    shared      BOOLEAN NOT NULL DEFAULT false,
    created_by  UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  ALTER TABLE custom_indicators ADD COLUMN IF NOT EXISTS shared BOOLEAN NOT NULL DEFAULT false;
`).catch(err => console.error('[customIndicators] table init error', err));

function rowToIndicator(r: any) {
  return {
    id: r.id,
    name: r.name,
    icon: r.icon,
    color: r.color,
    config: r.config,
    position: r.position,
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

// GET — lista os indicadores do próprio usuário + os que outros marcaram como compartilhados.
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT ci.*, u.name AS created_by_name
       FROM custom_indicators ci
       LEFT JOIN users u ON u.id = ci.created_by
       WHERE ci.created_by = $1 OR ci.shared = true
       ORDER BY ci.position ASC, ci.created_at ASC`,
      [req.user?.id]
    );
    res.json(result.rows.map(rowToIndicator));
  } catch (err) {
    console.error('[customIndicators:get]', err);
    res.status(500).json({ error: 'Erro ao buscar indicadores' });
  }
});

// POST — cria um novo indicador customizado. Privado por padrão (`shared` só true se pedido).
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, icon, color, config, shared = false } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: 'Nome é obrigatório.' }); return; }
  if (!icon?.trim()) { res.status(400).json({ error: 'Ícone é obrigatório.' }); return; }
  if (!color?.trim()) { res.status(400).json({ error: 'Cor é obrigatória.' }); return; }
  if (!config || typeof config !== 'object') { res.status(400).json({ error: 'Configuração inválida.' }); return; }

  try {
    const posRes = await pool.query('SELECT COALESCE(MAX(position), -1) + 1 AS pos FROM custom_indicators');
    const position = posRes.rows[0].pos;
    const result = await pool.query(
      `INSERT INTO custom_indicators (name, icon, color, config, position, shared, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [name.trim(), icon.trim(), color.trim(), JSON.stringify(config), position, !!shared, req.user?.id]
    );
    res.status(201).json(rowToIndicator(result.rows[0]));
  } catch (err) {
    console.error('[customIndicators:post]', err);
    res.status(500).json({ error: 'Erro ao criar indicador' });
  }
});

// PUT — atualiza um indicador (só o criador ou admin).
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  const { name, icon, color, config, position, shared } = req.body;

  try {
    const existing = await pool.query('SELECT * FROM custom_indicators WHERE id = $1', [id]);
    if (existing.rows.length === 0) { res.status(404).json({ error: 'Indicador não encontrado.' }); return; }
    const r = existing.rows[0];
    if (!canManage(r, req.user)) {
      res.status(403).json({ error: 'Você só pode editar indicadores criados por você.' });
      return;
    }

    const result = await pool.query(
      `UPDATE custom_indicators SET
         name = $1, icon = $2, color = $3, config = $4, position = $5, shared = $6, updated_at = NOW()
       WHERE id = $7 RETURNING *`,
      [
        name?.trim() ?? r.name,
        icon?.trim() ?? r.icon,
        color?.trim() ?? r.color,
        config ? JSON.stringify(config) : r.config,
        position ?? r.position,
        shared !== undefined ? !!shared : r.shared,
        id,
      ]
    );
    res.json(rowToIndicator(result.rows[0]));
  } catch (err) {
    console.error('[customIndicators:put]', err);
    res.status(500).json({ error: 'Erro ao atualizar indicador' });
  }
});

// DELETE — remove um indicador (só o criador ou admin).
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const existing = await pool.query('SELECT * FROM custom_indicators WHERE id = $1', [id]);
    if (existing.rows.length === 0) { res.status(404).json({ error: 'Indicador não encontrado.' }); return; }
    if (!canManage(existing.rows[0], req.user)) {
      res.status(403).json({ error: 'Você só pode excluir indicadores criados por você.' });
      return;
    }
    await pool.query('DELETE FROM custom_indicators WHERE id = $1', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[customIndicators:delete]', err);
    res.status(500).json({ error: 'Erro ao excluir indicador' });
  }
});

export default router;
