-- Tabela de contatos do cliente (alternativa ao JSONB, evita necessidade de ALTER TABLE clients)
CREATE TABLE IF NOT EXISTS client_contacts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id  BIGINT NOT NULL REFERENCES clients(client_id) ON DELETE CASCADE,
  nome       VARCHAR(255) NOT NULL,
  email      VARCHAR(255) NOT NULL DEFAULT '',
  area       VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_contacts_client ON client_contacts(client_id);
