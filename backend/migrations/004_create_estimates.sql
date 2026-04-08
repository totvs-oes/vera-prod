CREATE TABLE IF NOT EXISTS estimates (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type                        VARCHAR(10) NOT NULL CHECK (type IN ('rpa', 'ai')),

  -- Identificação
  nome                        VARCHAR(255) NOT NULL DEFAULT '',
  cliente                     VARCHAR(255) NOT NULL DEFAULT '',
  area                        VARCHAR(255) NOT NULL DEFAULT '',
  responsavel                 VARCHAR(255) NOT NULL DEFAULT '',

  -- Informações básicas (compartilhados)
  sistemas_utilizados         TEXT NOT NULL DEFAULT '',
  passo_a_passo               TEXT NOT NULL DEFAULT '',
  link_especificacao          VARCHAR(500) NOT NULL DEFAULT '',
  entrada_dados               VARCHAR(255) NOT NULL DEFAULT '',

  -- Informações básicas (RPA only)
  decisao_regras              VARCHAR(255) DEFAULT NULL,
  mudanca_processo            VARCHAR(255) DEFAULT NULL,
  mudanca_sistema             VARCHAR(255) DEFAULT NULL,
  captcha                     VARCHAR(255) DEFAULT NULL,

  -- Informações básicas (AI only)
  padrao_erp                  VARCHAR(255) DEFAULT NULL,
  nivel_raciocinio            VARCHAR(255) DEFAULT NULL,
  estabilidade_processo       VARCHAR(255) DEFAULT NULL,
  estabilidade_sistemas       VARCHAR(255) DEFAULT NULL,
  autenticacao_avancada       VARCHAR(255) DEFAULT NULL,

  -- Métricas (compartilhados)
  frequencia                  VARCHAR(50) NOT NULL DEFAULT '',
  volume_transacoes           INTEGER NOT NULL DEFAULT 0,
  tempo_medio_transacao       NUMERIC(10,2) NOT NULL DEFAULT 0,
  qtd_colaboradores           INTEGER NOT NULL DEFAULT 0,
  custo_total_mensal          NUMERIC(15,2) NOT NULL DEFAULT 0,
  carga_horaria_diaria        NUMERIC(5,2) NOT NULL DEFAULT 0,
  media_dias_mes              NUMERIC(5,2) NOT NULL DEFAULT 0,
  media_erros_humanos         NUMERIC(5,2) NOT NULL DEFAULT 0,

  -- Complexidade (compartilhados)
  qtd_etapas                  VARCHAR(50) NOT NULL DEFAULT '',
  dificuldade_decisoes        VARCHAR(50) NOT NULL DEFAULT '',
  media_casos_incompletos     NUMERIC(5,2) NOT NULL DEFAULT 0,
  qtd_aplicacoes              VARCHAR(50) NOT NULL DEFAULT '',
  percentual_digital          NUMERIC(5,2) NOT NULL DEFAULT 0,
  dados_escaneados            VARCHAR(50) NOT NULL DEFAULT '',

  -- Complexidade (RPA only)
  picos_processo              VARCHAR(50) DEFAULT NULL,
  citrix_vdi                  VARCHAR(50) DEFAULT NULL,
  tipos_acoes                 TEXT[] DEFAULT NULL,
  percentual_estruturado      VARCHAR(50) DEFAULT NULL,

  -- Complexidade (AI only)
  aprendizado_continuo        VARCHAR(50) DEFAULT NULL,
  apis_integrados             VARCHAR(50) DEFAULT NULL,
  percentual_nao_estruturado  VARCHAR(50) DEFAULT NULL,

  -- Estimativa (compartilhados)
  documentacao                NUMERIC(10,2) NOT NULL DEFAULT 0,
  homologacao                 NUMERIC(10,2) NOT NULL DEFAULT 0,
  operacao_assistida          NUMERIC(10,2) NOT NULL DEFAULT 0,
  acrescimo_horas             NUMERIC(10,2) NOT NULL DEFAULT 0,
  margem_percentual           NUMERIC(5,2) NOT NULL DEFAULT 15,
  percentual_sustentacao      NUMERIC(5,2) NOT NULL DEFAULT 5,
  custo_medio_rpa             NUMERIC(15,2) NOT NULL DEFAULT 200,
  comentarios                 TEXT NOT NULL DEFAULT '',

  -- Controle
  created_by                  UUID NOT NULL REFERENCES users(id),
  saved_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_estimates_created_by ON estimates(created_by);
CREATE INDEX IF NOT EXISTS idx_estimates_type ON estimates(type);
CREATE INDEX IF NOT EXISTS idx_estimates_cliente ON estimates(cliente);
