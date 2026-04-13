CREATE TABLE IF NOT EXISTS app_settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  label TEXT NOT NULL
);

INSERT INTO app_settings (key, value, label) VALUES
  ('fill_cargaHorariaDiaria',   '8',    'Carga Horária Diária (h)'),
  ('fill_mediaDiasMes',         '22',   'Média de Dias Úteis'),
  ('fill_percentualDigital',    '100',  '% Dados Digitais'),
  ('fill_documentacao',         '20',   'Documentação (h)'),
  ('fill_homologacao',          '20',   'Homologação (h)'),
  ('fill_operacaoAssistida',    '16',   'Operação Assistida (h)'),
  ('fill_acrescimoHoras',       '0',    'Acréscimo de Horas'),
  ('fill_margemPercentual',     '10',   'Margem (%)'),
  ('fill_percentualSustentacao','4.5',  '% Sustentação')
ON CONFLICT (key) DO NOTHING;
