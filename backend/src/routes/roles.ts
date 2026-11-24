import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { pool } from '../db';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireAdmin);

// List all roles with their permissions
router.get('/', async (_req: AuthRequest, res: Response): Promise<void> => {
  const rolesRes = await pool.query('SELECT * FROM roles ORDER BY name');
  const permsRes = await pool.query('SELECT * FROM role_permissions');

  const permsByRole = new Map<string, any[]>();
  permsRes.rows.forEach(p => {
    if (!permsByRole.has(p.role_id)) permsByRole.set(p.role_id, []);
    permsByRole.get(p.role_id)!.push({
      screen: p.screen,
      canRead: p.can_read,
      canWrite: p.can_write,
      canEdit: p.can_edit,
      canDelete: p.can_delete,
    });
  });

  res.json(rolesRes.rows.map(r => ({
    id: r.id,
    name: r.name,
    description: r.description,
    permissions: permsByRole.get(r.id) ?? [],
  })));
});

// Create role
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, description = '' } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: 'Nome é obrigatório' }); return; }
  try {
    const result = await pool.query(
      'INSERT INTO roles (name, description) VALUES ($1, $2) RETURNING *',
      [name.trim(), description.trim()]
    );
    res.status(201).json({ ...result.rows[0], permissions: [] });
  } catch (err: any) {
    if (err.code === '23505') res.status(409).json({ error: 'Já existe um papel com esse nome' });
    else res.status(500).json({ error: 'Erro ao criar papel' });
  }
});

// Update role name/description
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, description = '' } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: 'Nome é obrigatório' }); return; }
  const result = await pool.query(
    'UPDATE roles SET name=$1, description=$2 WHERE id=$3 RETURNING *',
    [name.trim(), description.trim(), req.params.id]
  );
  if (result.rows.length === 0) { res.status(404).json({ error: 'Papel não encontrado' }); return; }
  res.json(result.rows[0]);
});

// Delete role
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  await pool.query('DELETE FROM roles WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

// Upsert all permissions for a role
router.put('/:id/permissions', async (req: AuthRequest, res: Response): Promise<void> => {
  const { permissions } = req.body;
  if (!Array.isArray(permissions)) { res.status(400).json({ error: 'permissions deve ser um array' }); return; }

  await pool.query('DELETE FROM role_permissions WHERE role_id=$1', [req.params.id]);

  if (permissions.length > 0) {
    const values = permissions.map((_, i) =>
      `($${i * 6 + 1}, $${i * 6 + 2}, $${i * 6 + 3}, $${i * 6 + 4}, $${i * 6 + 5}, $${i * 6 + 6})`
    ).join(', ');
    const params = permissions.flatMap((p: any) => [
      req.params.id, p.screen,
      p.canRead ?? true, p.canWrite ?? false, p.canEdit ?? false, p.canDelete ?? false,
    ]);
    await pool.query(
      `INSERT INTO role_permissions (role_id, screen, can_read, can_write, can_edit, can_delete) VALUES ${values}`,
      params
    );
  }

  res.json({ ok: true });
});

export default router;
