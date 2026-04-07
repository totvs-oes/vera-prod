import { Router, Response } from 'express';
import { pool } from '../db';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

// Listar todos os usuários
router.get('/users', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, status, role, created_at
       FROM users
       ORDER BY
         CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
         created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('[admin/users]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atualizar status do usuário (approved / rejected / pending)
router.patch('/users/:id/status', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['approved', 'rejected', 'pending'].includes(status)) {
      res.status(400).json({ error: 'Status inválido. Use: approved, rejected ou pending' });
      return;
    }

    // Admin não pode alterar o próprio status
    if (id === req.user!.id) {
      res.status(400).json({ error: 'Você não pode alterar seu próprio status' });
      return;
    }

    const result = await pool.query(
      'UPDATE users SET status = $1 WHERE id = $2 RETURNING id, name, email, status, role',
      [status, id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Usuário não encontrado' });
      return;
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('[admin/status]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Promover / rebaixar role do usuário
router.patch('/users/:id/role', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!['user', 'admin'].includes(role)) {
      res.status(400).json({ error: 'Role inválido. Use: user ou admin' });
      return;
    }

    if (id === req.user!.id) {
      res.status(400).json({ error: 'Você não pode alterar seu próprio role' });
      return;
    }

    const result = await pool.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, status, role',
      [role, id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Usuário não encontrado' });
      return;
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('[admin/role]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;
