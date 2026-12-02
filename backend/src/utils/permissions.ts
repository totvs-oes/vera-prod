import { Response, NextFunction } from 'express';
import { pool } from '../db';
import { AuthRequest } from '../middleware/auth';

export async function hasScreenPermission(
  userId: string,
  screen: string,
  action: 'canRead' | 'canWrite' | 'canEdit' | 'canDelete'
): Promise<boolean> {
  const column = { canRead: 'can_read', canWrite: 'can_write', canEdit: 'can_edit', canDelete: 'can_delete' }[action];
  const result = await pool.query(
    `SELECT rp.${column} AS allowed
     FROM role_permissions rp
     JOIN users u ON u.role_id = rp.role_id
     WHERE u.id = $1 AND rp.screen = $2`,
    [userId, screen]
  );
  return result.rows[0]?.allowed === true;
}

type ScreenAction = 'canRead' | 'canWrite' | 'canEdit' | 'canDelete';

// Middleware: exige a permissão da tela no servidor (a checagem da UI sozinha não basta).
// `role admin` passa direto — bypass intencional, ver AGENTS.md.
export function requireScreen(screen: string, action: ScreenAction) {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    if (req.user?.role === 'admin') { next(); return; }
    if (req.user && await hasScreenPermission(req.user.id, screen, action)) { next(); return; }
    res.status(403).json({ error: 'Você não tem permissão para esta ação.' });
  };
}
