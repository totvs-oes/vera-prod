CREATE TABLE IF NOT EXISTS business_cases (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name      VARCHAR(255) NOT NULL DEFAULT '',
  responsible_name VARCHAR(255) NOT NULL DEFAULT '',
  data             JSONB NOT NULL DEFAULT '{}',
  created_by       UUID NOT NULL REFERENCES users(id),
  saved_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_business_cases_created_by ON business_cases(created_by);
CREATE INDEX IF NOT EXISTS idx_business_cases_client_name ON business_cases(client_name);
