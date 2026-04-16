-- Adiciona nome_fantasia direto na tabela clients
ALTER TABLE clients ADD COLUMN IF NOT EXISTS nome_fantasia VARCHAR(255) NOT NULL DEFAULT '';

-- Migra dados existentes de client_extra para clients
UPDATE clients c
SET nome_fantasia = ce.nome_fantasia
FROM client_extra ce
WHERE ce.client_id = c.client_id
  AND ce.nome_fantasia IS NOT NULL
  AND ce.nome_fantasia != '';

-- Remove colunas que não são mais utilizadas
ALTER TABLE clients DROP COLUMN IF EXISTS responsible_area;
ALTER TABLE clients DROP COLUMN IF EXISTS contact_email;
