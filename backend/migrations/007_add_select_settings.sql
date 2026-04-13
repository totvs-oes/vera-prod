INSERT INTO app_settings (key, value, label) VALUES
  ('fill_entradaDados',            'digital_estruturado', 'Entrada de Dados'),
  ('fill_dadosEscaneados',         'nao',                 'Dados Escaneados (OCR)'),
  ('fill_captcha',                 'nao',                 'CAPTCHA (apenas RPA)'),
  ('fill_padraoERP',               'padrao',              'Padrão do ERP (apenas IA)'),
  ('fill_autenticacaoAvancada',    'nao',                 'Autenticação Avançada (apenas IA)'),
  ('fill_percentualNaoEstruturado','0_10',                '% Dados Não Estruturados (apenas IA)')
ON CONFLICT (key) DO NOTHING;
