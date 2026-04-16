-- Adiciona client_id em estimates vinculado à tabela clients
ALTER TABLE estimates
  ADD COLUMN IF NOT EXISTS client_id BIGINT REFERENCES clients(client_id) ON DELETE SET NULL;

-- Backfill: tenta casar pelo nome (case-insensitive, sem espaços extras)
UPDATE estimates e
SET client_id = c.client_id
FROM clients c
WHERE LOWER(TRIM(e.cliente)) = LOWER(TRIM(c.client_name))
  AND e.client_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_estimates_client_id ON estimates(client_id);
