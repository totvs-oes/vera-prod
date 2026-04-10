CREATE TABLE IF NOT EXISTS lookup_items (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type       VARCHAR(50)  NOT NULL,
  label      TEXT         NOT NULL,
  ord        SMALLINT     DEFAULT 0,
  active     BOOLEAN      DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS lookup_items_type_idx ON lookup_items (type);
