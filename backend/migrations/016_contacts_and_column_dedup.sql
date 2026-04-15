-- 1. Adiciona coluna de contatos na tabela de clientes
ALTER TABLE clients ADD COLUMN IF NOT EXISTS contacts JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Corrige duplicidade de colunas no kanban:
--    - Redireciona cards das colunas duplicadas para a mais antiga
UPDATE pipeline_cards pc
SET column_id = keeper.id
FROM (
  SELECT DISTINCT ON (name) id, name
  FROM pipeline_columns
  ORDER BY name, created_at ASC
) AS keeper
JOIN pipeline_columns dup ON dup.name = keeper.name AND dup.id <> keeper.id
WHERE pc.column_id = dup.id;

-- Também corrige histórico de movimentações que referenciam colunas duplicadas
-- (nenhuma FK direta, mas os valores de old_value/new_value são nomes, não IDs — sem problema)

-- Remove colunas duplicadas (mantém a mais antiga de cada nome)
DELETE FROM pipeline_columns
WHERE id NOT IN (
  SELECT DISTINCT ON (name) id
  FROM pipeline_columns
  ORDER BY name, created_at ASC
);

-- 3. Adiciona constraint UNIQUE no nome da coluna para evitar futuros duplicados
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pipeline_columns_name_unique'
  ) THEN
    ALTER TABLE pipeline_columns ADD CONSTRAINT pipeline_columns_name_unique UNIQUE (name);
  END IF;
END $$;
