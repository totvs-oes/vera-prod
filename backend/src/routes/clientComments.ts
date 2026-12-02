import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireApproved);

// Ensure table exists
pool.query(`
  CREATE TABLE IF NOT EXISTS client_analysis_comments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_name TEXT NOT NULL,
    user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
    user_name   TEXT NOT NULL,
    text        TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_client_analysis_comments_client ON client_analysis_comments(client_name);
`).catch(err => console.error('[clientComments] table init error', err));

// List comments for a client
router.get('/:clientName', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT id, client_name, user_id, user_name, text, created_at
       FROM client_analysis_comments
       WHERE client_name = $1
       ORDER BY created_at DESC`,
      [req.params.clientName]
    );
    res.json(result.rows.map(r => ({
      id: r.id,
      clientName: r.client_name,
      userId: r.user_id,
      userName: r.user_name,
      text: r.text,
      createdAt: r.created_at,
    })));
  } catch (err) {
    console.error('[clientComments] get error', err);
    res.status(500).json({ error: 'Erro ao buscar comentários' });
  }
});

// Add a comment
router.post('/:clientName', async (req: AuthRequest, res: Response): Promise<void> => {
  const { text } = req.body;
  if (!text?.trim()) {
    res.status(400).json({ error: 'Comentário não pode estar vazio.' });
    return;
  }
  try {
    // Resolve user display name from users table
    const userRow = await pool.query('SELECT name, email FROM users WHERE id = $1', [req.user!.id]);
    const userName = userRow.rows[0]?.name || req.user!.email;

    const result = await pool.query(
      `INSERT INTO client_analysis_comments (client_name, user_id, user_name, text)
       VALUES ($1, $2, $3, $4)
       RETURNING id, client_name, user_id, user_name, text, created_at`,
      [req.params.clientName, req.user!.id, userName, text.trim()]
    );
    const r = result.rows[0];
    res.status(201).json({
      id: r.id,
      clientName: r.client_name,
      userId: r.user_id,
      userName: r.user_name,
      text: r.text,
      createdAt: r.created_at,
    });
  } catch (err) {
    console.error('[clientComments] post error', err);
    res.status(500).json({ error: 'Erro ao salvar comentário' });
  }
});

// Delete a comment (only the author)
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const check = await pool.query(
      'SELECT user_id FROM client_analysis_comments WHERE id = $1',
      [req.params.id]
    );
    if (check.rows.length === 0) {
      res.status(404).json({ error: 'Comentário não encontrado.' });
      return;
    }
    if (check.rows[0].user_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Sem permissão para excluir este comentário.' });
      return;
    }
    await pool.query('DELETE FROM client_analysis_comments WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[clientComments] delete error', err);
    res.status(500).json({ error: 'Erro ao excluir comentário' });
  }
});

export default router;
