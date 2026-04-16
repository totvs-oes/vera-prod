-- Tabela auxiliar para campos extras do cliente (evita ALTER TABLE clients que requer owner)
CREATE TABLE IF NOT EXISTS client_extra (
  client_id     BIGINT PRIMARY KEY REFERENCES clients(client_id) ON DELETE CASCADE,
  nome_fantasia VARCHAR(255) NOT NULL DEFAULT '',
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
