-- BC global defaults (percentages stored as fractions, currency as raw numbers)
INSERT INTO app_settings (key, value, label) VALUES
  ('bc_wacc',                    '0.15', 'WACC padrão'),
  ('bc_taxRate',                 '0.31', 'Alíquota IR/CSLL'),
  ('bc_terminationCost',         '0',    'Custo Médio de Desligamento (R$)'),
  ('bc_terminationFteThreshold', '1',    'FTE Threshold para Desligamento'),

  ('bc_meritocracy_y1', '0', 'Meritocracia Ano 1'),
  ('bc_meritocracy_y2', '0', 'Meritocracia Ano 2'),
  ('bc_meritocracy_y3', '0', 'Meritocracia Ano 3'),
  ('bc_meritocracy_y4', '0', 'Meritocracia Ano 4'),
  ('bc_meritocracy_y5', '0', 'Meritocracia Ano 5'),
  ('bc_meritocracy_y6', '0', 'Meritocracia Ano 6'),
  ('bc_meritocracy_y7', '0', 'Meritocracia Ano 7'),

  ('bc_salaryInflation_y1', '0', 'Inflação Salário Ano 1'),
  ('bc_salaryInflation_y2', '0', 'Inflação Salário Ano 2'),
  ('bc_salaryInflation_y3', '0', 'Inflação Salário Ano 3'),
  ('bc_salaryInflation_y4', '0', 'Inflação Salário Ano 4'),
  ('bc_salaryInflation_y5', '0', 'Inflação Salário Ano 5'),
  ('bc_salaryInflation_y6', '0', 'Inflação Salário Ano 6'),
  ('bc_salaryInflation_y7', '0', 'Inflação Salário Ano 7'),

  ('bc_otherInflation_y1', '0', 'Inflação Demais Despesas Ano 1'),
  ('bc_otherInflation_y2', '0', 'Inflação Demais Despesas Ano 2'),
  ('bc_otherInflation_y3', '0', 'Inflação Demais Despesas Ano 3'),
  ('bc_otherInflation_y4', '0', 'Inflação Demais Despesas Ano 4'),
  ('bc_otherInflation_y5', '0', 'Inflação Demais Despesas Ano 5'),
  ('bc_otherInflation_y6', '0', 'Inflação Demais Despesas Ano 6'),
  ('bc_otherInflation_y7', '0', 'Inflação Demais Despesas Ano 7'),

  ('bc_backofficeGrowth_y1', '0', 'Crescimento BackOffice Ano 1'),
  ('bc_backofficeGrowth_y2', '0', 'Crescimento BackOffice Ano 2'),
  ('bc_backofficeGrowth_y3', '0', 'Crescimento BackOffice Ano 3'),
  ('bc_backofficeGrowth_y4', '0', 'Crescimento BackOffice Ano 4'),
  ('bc_backofficeGrowth_y5', '0', 'Crescimento BackOffice Ano 5'),
  ('bc_backofficeGrowth_y6', '0', 'Crescimento BackOffice Ano 6'),
  ('bc_backofficeGrowth_y7', '0', 'Crescimento BackOffice Ano 7')
ON CONFLICT (key) DO NOTHING;
