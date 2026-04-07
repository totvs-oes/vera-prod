-- Tabela de usuários (gen_random_uuid é nativo no PostgreSQL 13+, sem necessidade de extensão)
CREATE TABLE IF NOT EXISTS users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(255) NOT NULL,
  email       VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  status      VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  role        VARCHAR(20) DEFAULT 'user'    CHECK (role   IN ('user', 'admin')),
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índice no email para buscas rápidas
CREATE INDEX IF NOT EXISTS users_email_idx ON users (email);

-- -------------------------------------------------------
-- Crie o primeiro usuário admin manualmente após a migration:
--
-- 1. Gere o hash da senha no Node.js:
--    node -e "const b=require('bcryptjs'); b.hash('suaSenha',12).then(console.log)"
--
-- 2. Insira o admin:
--    INSERT INTO users (name, email, password_hash, status, role)
--    VALUES ('Admin', 'admin@suaempresa.com', '<hash_gerado>', 'approved', 'admin');
-- -------------------------------------------------------
