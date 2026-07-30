# V.E.R.A

Plataforma de gestão comercial e de automações. Centraliza o pipeline de vendas, reuniões, propostas, business cases e análise de viabilidade de projetos de RPA e IA.

## Funcionalidades

- **Pipeline Kanban** — gestão de oportunidades com colunas customizáveis, scores, temperaturas e exportação para Excel
- **Reuniões** — calendário de reuniões vinculado ao pipeline (visão mensal e semanal)
- **Calculadora de Viabilidade** — estimativa de ROI e payback de automações
- **Painel Executivo** — visão consolidada por cliente com métricas de resultado
- **Business Case** — geração de documentos estruturados por oportunidade
- **Propostas** — criação e gestão de propostas comerciais com exportação PPTX/DOCX
- **Cadastros** — gerenciamento de clientes, contatos e usuários
- **Controle de acesso** — perfis admin e usuário com permissões por módulo

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, shadcn-ui |
| Backend | Express.js, TypeScript, Node.js |
| Banco de dados | PostgreSQL |
| Autenticação | JWT + bcryptjs |
| IA | Anthropic Claude API |
| Deploy | Docker Compose (via SSH + GitHub Actions) |

## Pré-requisitos

- Node.js 18+
- PostgreSQL 14+

## Instalação

```bash
# Clone o repositório
git clone <URL_DO_REPOSITÓRIO>
cd fast-assessment

# Instale todas as dependências (raiz + frontend + backend)
npm run install:all
```

## Variáveis de ambiente

Crie o arquivo `backend/.env` baseado no exemplo:

```bash
cp backend/.env.example backend/.env
```

| Variável | Descrição |
|---|---|
| `DATABASE_URL` | String de conexão PostgreSQL |
| `JWT_SECRET` | Chave secreta para assinar tokens JWT |
| `PORT` | Porta do backend (padrão: `3001`) |
| `FRONTEND_URL` | URL do frontend para CORS (padrão: `http://localhost:8080`) |
| `AI_API_URL` | Endpoint do proxy de IA |
| `AI_API_KEY` | Chave de acesso ao proxy de IA |

## Rodando localmente

```bash
# Frontend + Backend juntos
npm run dev

# Ou separados
npm run dev:frontend   # porta 8080
npm run dev:backend    # porta 3001
```

## Build

```bash
npm run build
```

## Estrutura do projeto

```
fast-assessment/
├── frontend/
│   └── src/
│       ├── components/     # Componentes reutilizáveis (UI, pipeline, etc.)
│       ├── context/        # Contextos React (Auth, Pipeline)
│       ├── lib/            # API client e utilitários
│       ├── pages/          # Páginas da aplicação
│       └── types/          # Tipos TypeScript compartilhados
├── backend/
│   └── src/
│       ├── routes/         # Rotas Express por módulo
│       ├── middleware/      # Auth e outros middlewares
│       └── index.ts        # Entry point do servidor
├── package.json            # Scripts raiz (concurrently)
└── docker-compose.yml      # Orquestração dos containers (frontend, backend, banco)
```

## Deploy

O deploy é feito via Docker Compose em um servidor próprio, acionado por SSH através do GitHub Actions (`.github/workflows/deploy.yml`) a cada push na branch `develop`. Veja [README-DOCKER.md](./README-DOCKER.md) para detalhes de como rodar os containers localmente ou em produção.
