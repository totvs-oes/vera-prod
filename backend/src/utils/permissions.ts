import { pool } from '../db';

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
