import { Response } from 'express';
import { Router } from '../utils/asyncRouter';
import { pool } from '../db';
import { authenticate, requireApproved, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireApproved);

// GET /api/users — lista usuários aprovados para uso em dropdowns
router.get('/', async (_req: AuthRequest, res: Response): Promise<void> => {
  const result = await pool.query(
    `SELECT id, name, email FROM users WHERE status = 'approved' ORDER BY name ASC`
  );
  res.json(result.rows.map(r => ({ id: r.id, name: r.name, email: r.email })));
});

export default router;
