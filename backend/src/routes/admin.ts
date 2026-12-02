import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import bcrypt from 'bcryptjs';
import { pool } from '../db';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

// Listar todos os usuários
router.get('/users', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.status, u.role, u.role_id, r.name AS role_name, u.created_at
       FROM users u
       LEFT JOIN roles r ON r.id = u.role_id
       ORDER BY
         CASE u.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
         u.created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('[admin/users]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atualizar status do usuário
router.patch('/users/:id/status', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['approved', 'rejected', 'pending', 'inactive'].includes(status)) {
      res.status(400).json({ error: 'Status inválido. Use: approved, rejected, pending ou inactive' });
      return;
    }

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

// Reset de senha do usuário
router.patch('/users/:id/reset-password', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#';
    const newPassword = Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');

    const passwordHash = await bcrypt.hash(newPassword, 12);

    const result = await pool.query(
      'UPDATE users SET password_hash = $1, must_change_password = TRUE WHERE id = $2 RETURNING id, name, email',
      [passwordHash, id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Usuário não encontrado' });
      return;
    }

    res.json({ ...result.rows[0], newPassword });
  } catch (err) {
    console.error('[admin/reset-password]', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atribuir papel (role_id) ao usuário
router.patch('/users/:id/role-assignment', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { roleId } = req.body;
    await pool.query('UPDATE users SET role_id=$1 WHERE id=$2', [roleId || null, req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[admin/role-assignment]', err);
    res.status(500).json({ error: 'Erro ao atribuir papel' });
  }
});

export default router;
