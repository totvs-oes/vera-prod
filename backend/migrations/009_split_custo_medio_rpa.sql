-- Restore RPA-only label for fill_custoMedioRPA
UPDATE app_settings SET label = 'Custo Médio — TCEC (R$)' WHERE key = 'fill_custoMedioRPA';

-- Add AI-specific recurrent value setting
INSERT INTO app_settings (key, value, label) VALUES
  ('fill_ai_custoMedioRPA', '__skip__', 'Valor Recorrente da Automação (Mensal)')
ON CONFLICT (key) DO NOTHING;
