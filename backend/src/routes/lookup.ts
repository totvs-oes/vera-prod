import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { pool } from '../db';
import { authenticate, requireApproved, requireAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireApproved);

// Listar itens por type
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { type } = req.query;
  if (!type || typeof type !== 'string') {
    res.status(400).json({ error: 'Parâmetro "type" obrigatório' });
    return;
  }
  try {
    const result = await pool.query(
      `SELECT id, type, label, ord, active, created_at
       FROM lookup_items
       WHERE type = $1 AND active = TRUE
       ORDER BY label ASC`,
      [type]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('[lookup:get]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Criar item (admin only)
router.post('/', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { type, label } = req.body;
  if (!type || !label || typeof type !== 'string' || typeof label !== 'string') {
    res.status(400).json({ error: 'Campos "type" e "label" são obrigatórios' });
    return;
  }

  const trimmedLabel = label.trim();
  if (!trimmedLabel) {
    res.status(400).json({ error: 'Label não pode ser vazio' });
    return;
  }

  try {
    // Verificar duplicata (case-insensitive)
    const dup = await pool.query(
      `SELECT id FROM lookup_items WHERE type = $1 AND LOWER(label) = LOWER($2) AND active = TRUE`,
      [type, trimmedLabel]
    );
    if (dup.rows.length > 0) {
      res.status(409).json({ error: `"${trimmedLabel}" já está cadastrado nesta categoria` });
      return;
    }

    // Pegar próximo ord
    const ordResult = await pool.query(
      `SELECT COALESCE(MAX(ord), 0) + 1 AS next_ord FROM lookup_items WHERE type = $1`,
      [type]
    );
    const nextOrd = ordResult.rows[0].next_ord;

    const result = await pool.query(
      `INSERT INTO lookup_items (type, label, ord) VALUES ($1, $2, $3) RETURNING *`,
      [type, trimmedLabel, nextOrd]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('[lookup:post]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Deletar item (admin only) - soft delete
router.delete('/:id', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `UPDATE lookup_items SET active = FALSE WHERE id = $1 RETURNING id`,
      [id]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Item não encontrado' });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    console.error('[lookup:delete]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;
