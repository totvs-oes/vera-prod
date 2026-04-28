CREATE TABLE IF NOT EXISTS client_analysis_comments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name TEXT NOT NULL,
  user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  user_name   TEXT NOT NULL,
  text        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_analysis_comments_client ON client_analysis_comments(client_name);
