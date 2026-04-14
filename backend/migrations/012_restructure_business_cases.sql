-- Recria a tabela business_cases com colunas normalizadas
-- (tabela foi criada na migration 011 sem dados, pode ser recriada)

DROP TABLE IF EXISTS business_cases;

CREATE TABLE business_cases (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Identificação
  client_name               VARCHAR(255) NOT NULL DEFAULT '',
  responsible_name          VARCHAR(255) NOT NULL DEFAULT '',

  -- Premissas escalares
  start_year                INTEGER       NOT NULL DEFAULT 0,
  start_month               INTEGER       NOT NULL DEFAULT 1,
  termination_cost          NUMERIC(15,2) NOT NULL DEFAULT 0,
  termination_fte_threshold NUMERIC(10,4) NOT NULL DEFAULT 0,
  wacc                      NUMERIC(10,6) NOT NULL DEFAULT 0.15,
  tax_rate                  NUMERIC(10,6) NOT NULL DEFAULT 0.31,
  perpetuity_growth         NUMERIC(10,6) NOT NULL DEFAULT 0.02,

  -- Premissas anuais (7 valores cada)
  meritocracy               NUMERIC(10,6)[] NOT NULL DEFAULT '{}',
  salary_inflation          NUMERIC(10,6)[] NOT NULL DEFAULT '{}',
  other_expenses_inflation  NUMERIC(10,6)[] NOT NULL DEFAULT '{}',
  backoffice_growth         NUMERIC(10,6)[] NOT NULL DEFAULT '{}',

  -- Dados variáveis (arrays de objetos)
  consulting_projects       JSONB NOT NULL DEFAULT '[]',
  automations               JSONB NOT NULL DEFAULT '[]',
  recurring_costs           JSONB NOT NULL DEFAULT '[]',

  -- Controle
  created_by                UUID NOT NULL REFERENCES users(id),
  saved_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_business_cases_created_by  ON business_cases(created_by);
CREATE INDEX idx_business_cases_client_name ON business_cases(client_name);
