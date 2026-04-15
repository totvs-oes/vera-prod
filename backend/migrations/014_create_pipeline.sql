-- Pipeline: colunas do kanban
CREATE TABLE IF NOT EXISTS pipeline_columns (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(255) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  position    INTEGER NOT NULL DEFAULT 0,
  color       VARCHAR(50) NOT NULL DEFAULT '#6366f1',
  is_default  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pipeline: cards (clientes)
CREATE TABLE IF NOT EXISTS pipeline_cards (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  column_id             UUID NOT NULL REFERENCES pipeline_columns(id),
  position              INTEGER NOT NULL DEFAULT 0,

  -- Identificação
  client_name           VARCHAR(255) NOT NULL,
  responsible           VARCHAR(255) NOT NULL DEFAULT '',

  -- Classificação
  temperature           VARCHAR(20) NOT NULL DEFAULT 'morno',  -- quente | morno | frio
  priority              VARCHAR(20) NOT NULL DEFAULT 'media',  -- alta | media | baixa
  technology            VARCHAR(20) NOT NULL DEFAULT 'RPA',    -- RPA | IA | RPA+IA

  -- Status
  current_status        VARCHAR(200) NOT NULL DEFAULT '',
  blocked               BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_reason        TEXT NOT NULL DEFAULT '',

  -- Métricas
  opportunities_count   INTEGER NOT NULL DEFAULT 0,
  estimated_value       NUMERIC(15,2) NOT NULL DEFAULT 0,

  -- Score (1–5 cada dimensão)
  score_financial       INTEGER NOT NULL DEFAULT 3,
  score_opportunities   INTEGER NOT NULL DEFAULT 3,
  score_conversion      INTEGER NOT NULL DEFAULT 3,
  score_urgency         INTEGER NOT NULL DEFAULT 3,
  score_data            INTEGER NOT NULL DEFAULT 3,
  score_complexity      INTEGER NOT NULL DEFAULT 3,

  -- Detalhes
  next_step             TEXT NOT NULL DEFAULT '',
  notes                 TEXT NOT NULL DEFAULT '',
  last_contact_at       TIMESTAMPTZ,

  created_by            UUID REFERENCES users(id),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pipeline: histórico de ações
CREATE TABLE IF NOT EXISTS pipeline_history (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id     UUID NOT NULL REFERENCES pipeline_cards(id) ON DELETE CASCADE,
  action      VARCHAR(100) NOT NULL,
  detail      TEXT NOT NULL DEFAULT '',
  old_value   TEXT NOT NULL DEFAULT '',
  new_value   TEXT NOT NULL DEFAULT '',
  created_by  UUID REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pipeline_cards_column  ON pipeline_cards(column_id);
CREATE INDEX IF NOT EXISTS idx_pipeline_cards_updated ON pipeline_cards(updated_at);
CREATE INDEX IF NOT EXISTS idx_pipeline_history_card  ON pipeline_history(card_id);

-- Colunas padrão
INSERT INTO pipeline_columns (name, description, position, color, is_default) VALUES
  ('LEAD QUALIFICADO',      'Lead validado no aguardo da primeira apresentação.', 0, '#3b82f6', TRUE),
  ('ALINHAMENTO SOLUÇÃO',   'Solução apresentada, interesse confirmado.', 1, '#8b5cf6', TRUE),
  ('DISCOVERY',             'Detalhamento de processos e coleta de volumetria.', 2, '#f59e0b', TRUE),
  ('BUSINESS CASE',         'Construção e formalização do BC com ROI, custos e benefícios.', 3, '#10b981', TRUE),
  ('REVISÃO FINAL',         'Reunião final de apresentação e negociação com stakeholders.', 4, '#06b6d4', TRUE),
  ('PREPARAÇÃO CONTRATUAL', 'Contrato em elaboração ou disponível para assinatura.', 5, '#84cc16', TRUE),
  ('CANCELADO',             'Oportunidade declinada ou cancelada.', 6, '#ef4444', TRUE),
  ('FINALIZADO',            'Nenhuma outra ação necessária.', 7, '#6b7280', TRUE)
ON CONFLICT DO NOTHING;
