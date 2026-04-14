INSERT INTO app_settings (key, value, label) VALUES
  ('ai_system_prompt', 'Você é uma assistente virtual especializada em automação de processos e business case. Responda de forma clara e objetiva.', 'Prompt do Sistema (IA)'),
  ('ai_model',         'gpt-4o',  'Modelo (IA)'),
  ('ai_temperature',   '0',       'Temperatura (IA)'),
  ('ai_max_tokens',    '512',     'Máx. Tokens (IA)')
ON CONFLICT (key) DO NOTHING;
