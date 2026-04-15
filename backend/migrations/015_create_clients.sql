-- Tabela de clientes (CNPJ + razão social)
CREATE TABLE IF NOT EXISTS clients (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cnpj       VARCHAR(18) UNIQUE,
  name       VARCHAR(255) NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clients_name ON clients(name);
CREATE INDEX IF NOT EXISTS idx_clients_cnpj ON clients(cnpj);

-- Referência de cliente no pipeline
ALTER TABLE pipeline_cards
  ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES clients(id);

CREATE INDEX IF NOT EXISTS idx_pipeline_cards_client ON pipeline_cards(client_id);
