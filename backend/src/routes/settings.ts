import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, requireApproved, requireAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireApproved);

// Listar todas as configurações
router.get('/', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(`SELECT key, value, label FROM app_settings ORDER BY key`);
    res.json(result.rows);
  } catch (err) {
    console.error('[settings:get]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atualizar configuração (admin only)
router.put('/:key', requireAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  const { key } = req.params;
  const { value } = req.body;

  if (value === undefined || value === null || String(value).trim() === '') {
    res.status(400).json({ error: 'Valor não pode ser vazio' });
    return;
  }

  try {
    const result = await pool.query(
      `UPDATE app_settings SET value = $1 WHERE key = $2 RETURNING *`,
      [String(value).trim(), key]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Configuração não encontrada' });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('[settings:put]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;
