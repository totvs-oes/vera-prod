import { pool } from './db';

export async function runMigrations() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS roles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(100) NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS role_permissions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      screen VARCHAR(100) NOT NULL,
      can_read    BOOLEAN NOT NULL DEFAULT true,
      can_write   BOOLEAN NOT NULL DEFAULT false,
      can_edit    BOOLEAN NOT NULL DEFAULT false,
      can_delete  BOOLEAN NOT NULL DEFAULT false,
      UNIQUE(role_id, screen)
    );
  `);

  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS role_id UUID REFERENCES roles(id);`);
  await pool.query(`ALTER TABLE estimates ADD COLUMN IF NOT EXISTS margem_recorrente NUMERIC NOT NULL DEFAULT 0;`);
}
