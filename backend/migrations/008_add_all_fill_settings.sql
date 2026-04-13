-- Todos novos campos de "Preencher Campos" (default __skip__ = Não preencher)
INSERT INTO app_settings (key, value, label) VALUES
  -- Compartilhados - Métricas
  ('fill_frequencia',             '__skip__', 'Frequência'),
  ('fill_volumeTransacoes',       '__skip__', 'Volume de Transações'),
  ('fill_tempoMedioTransacao',    '__skip__', 'Tempo Médio por Transação (min)'),
  ('fill_qtdColaboradores',       '__skip__', 'Qtd. de Colaboradores'),
  ('fill_custoTotalMensal',       '__skip__', 'Custo Total Mensal (R$)'),
  ('fill_mediaErrosHumanos',      '__skip__', 'Média de Erros Humanos (%)'),
  -- Compartilhados - Complexidade
  ('fill_mediaCasosIncompletos',  '__skip__', 'Casos Incompletos (%)'),
  -- Compartilhados - Estimativa
  ('fill_custoMedioRPA',          '__skip__', 'Custo Médio — TCEC (R$)'),
  -- RPA - Viabilidade
  ('fill_decisaoRegras',          '__skip__', 'Tipo de Decisão'),
  ('fill_mudancaProcesso',        '__skip__', 'Estabilidade do Processo'),
  ('fill_mudancaSistema',         '__skip__', 'Estabilidade dos Sistemas'),
  -- RPA - Complexidade
  ('fill_picosProcesso',          '__skip__', 'Picos do Processo'),
  ('fill_rpa_qtdEtapas',          '__skip__', 'Quantidade de Etapas'),
  ('fill_rpa_dificuldadeDecisoes','__skip__', 'Dificuldade das Decisões'),
  ('fill_rpa_qtdAplicacoes',      '__skip__', 'Nº de Aplicações'),
  ('fill_citrixVDI',              '__skip__', 'Citrix / VDI'),
  ('fill_percentualEstruturado',  '__skip__', '% Dados Estruturados'),
  -- IA - Viabilidade
  ('fill_nivelRaciocinio',        '__skip__', 'Nível de Raciocínio'),
  ('fill_estabilidadeProcesso',   '__skip__', 'Estabilidade do Processo (IA)'),
  ('fill_estabilidadeSistemas',   '__skip__', 'Estabilidade dos Sistemas (IA)'),
  -- IA - Complexidade
  ('fill_aprendizadoContinuo',    '__skip__', 'Aprendizado Contínuo'),
  ('fill_ai_qtdEtapas',           '__skip__', 'Quantidade de Etapas (IA)'),
  ('fill_ai_dificuldadeDecisoes', '__skip__', 'Dificuldade das Decisões (IA)'),
  ('fill_ai_qtdAplicacoes',       '__skip__', 'Nº de Aplicações / Sistemas (IA)'),
  ('fill_apisIntegrados',         '__skip__', 'APIs e Serviços Externos')
ON CONFLICT (key) DO NOTHING;
