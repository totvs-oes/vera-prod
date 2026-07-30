# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**V.E.R.A** — plataforma de gestão comercial e automações (RPA/IA): pipeline de vendas (Kanban), reuniões, calculadora de viabilidade, painel executivo, business case e propostas comerciais (PPTX/DOCX).

Monorepo com dois pacotes independentes (`frontend/`, `backend/`) mais um `package.json` raiz que só orquestra os dois via `concurrently`.

## Commands

Run from the repo root unless noted:

```bash
npm run install:all      # instala deps de frontend/ e backend/
npm run dev               # frontend (8080) + backend (3001) juntos
npm run dev:frontend      # só frontend (Vite)
npm run dev:backend       # só backend (ts-node-dev, hot reload)
npm run build              # build de produção do frontend (build --prefix frontend)
```

Frontend (`cd frontend`):
```bash
npm run lint               # eslint .
npm run test                # vitest run (single run)
npm run test:watch          # vitest (watch)
npx vitest run path/to/file.test.ts        # rodar um arquivo de teste único
npx vitest run -t "nome do teste"          # rodar um teste específico por nome
```

Backend (`cd backend`):
```bash
npm run dev                 # ts-node-dev --respawn --transpile-only src/index.ts
npm run build                # tsc -> dist/
npm run start                 # node dist/index.js (produção)
```
Não há suíte de testes no backend nem lint configurado em nenhum dos dois pacotes além do ESLint do frontend.

## Environment

Backend lê `backend/.env` (baseado em `backend/.env.example`): `DATABASE_URL`, `JWT_SECRET`, `PORT` (padrão 3001), `FRONTEND_URL` (CORS), `AI_API_URL`/`AI_API_KEY` (proxy Anthropic Claude).

Frontend lê `VITE_API_URL` em build time (Vercel); em dev usa o proxy do Vite (`/api` → `localhost:3001`); em Docker usa URLs relativas com nginx fazendo proxy de `/api`.

## Architecture

### Backend (Express + TypeScript + pg, sem ORM)

- `src/index.ts` monta o app: CORS, `express.json({ limit: '50mb' })` (necessário para upload de templates em base64), monta uma rota Express por módulo sob `/api/*`, e **também serve o build estático do frontend** com fallback SPA (`app.get('*')`) — o backend é o único processo servido em produção fora do Vercel. Detecta se está rodando na Vercel via `process.env.VERCEL` para não chamar `app.listen`.
- `src/db.ts` exporta um único `Pool` do `pg` compartilhado por todas as rotas — sem camada de repositório/ORM, queries SQL cruas dentro de cada arquivo de rota.
- Autenticação: JWT (`src/middleware/auth.ts`) — `authenticate` popula `req.user` (`id`, `email`, `role`, `status`); `requireAdmin` e `requireApproved` são middlewares adicionais aplicados por rota.
- Autorização granular por tela: `src/utils/permissions.ts#hasScreenPermission(userId, screen, action)` consulta `role_permissions` join `users` — RBAC dinâmico (papéis/roles configuráveis via `src/routes/roles.ts`), separado do `role` simples (`admin`/`user`) usado para acesso administrativo geral. Um usuário `admin` faz bypass total das checagens de tela (tanto no frontend quanto implícito no backend).
- Uploads grandes (templates Word/PPTX) usam upload em chunks (endpoints `/chunk`) para não estourar o limite de 4.5 MB de request da Vercel — ver `apiUploadWordTemplate`/`apiUploadPPTXTemplate` no frontend e as rotas correspondentes em `src/routes/settings.ts`.
- `src/routes/aiChat.ts` faz proxy para a API da Anthropic (`AI_API_URL`/`AI_API_KEY`) — usado pelas features de geração assistida por IA na calculadora e propostas.

### Frontend (React 18 + Vite + TypeScript + Tailwind + shadcn-ui)

- Roteamento centralizado em `src/App.tsx`: cada rota protegida usa `<ProtectedRoute screen="...">` ou `adminOnly`, onde `screen` corresponde às chaves definidas em `src/types/permissions.ts#SCREENS` (`pipeline`, `calculadora`, `painel_executivo`, `business_case`, `propostas`, `clientes`, `reunioes`). Adicionar uma nova página protegida exige registrar a screen ali antes.
- `src/context/AuthContext.tsx` guarda o JWT em `localStorage`, hidrata o usuário via `/api/auth/me` no load, e expõe `can(screen, action)` — a mesma lógica de permissão do backend replicada no cliente para gating de UI (admin sempre `true`).
- `src/context/PipelineContext.tsx` e `src/context/BusinessCaseContext.tsx` guardam estado global de cada módulo (compartilhado entre página e componentes filhos).
- `src/lib/api.ts` é o único client HTTP — todas as chamadas ao backend passam por funções `api*` aqui (não há camada de fetch espalhada pelos componentes); `apiUrl()` resolve a base conforme o ambiente (dev/Docker/Vercel).
- Núcleo de negócio das calculadoras de viabilidade vive em `src/lib/rpa-calculator.ts` (automação RPA) e `src/lib/ai-calculator.ts` (projetos de IA) — funções puras de cálculo (ROI, payback, TIR via Newton-Raphson, ponderação de complexidade) consumidas pelos componentes de formulário (`components/rpa/*`, `components/ai/*`) e pelo `CalcMemory`/`VplMemoriaModal` que expõem a memória de cálculo ao usuário.
- `src/lib/proposal-generators.ts` (~1000 linhas) gera as propostas comerciais em PPTX (`pptxgenjs`), DOCX (`docx` + `docxtemplater`/`pizzip` para templates enviados pelo usuário, `mammoth` para preview) e PDF (`jspdf`), reaproveitando os resultados de `rpa-calculator`/`ai-calculator`.
- Alias `@` → `frontend/src` (configurado em `vite.config.ts` e `tsconfig.json`).
- Testes: Vitest + Testing Library + jsdom (`vitest.config.ts`), setup em `src/test/setup.ts`, specs em `src/**/*.{test,spec}.{ts,tsx}` (hoje só há um teste de exemplo).

## Padronização de UI (telas novas devem seguir isso)

O projeto está migrando de padrões ad-hoc por página para componentes compartilhados. O
levantamento completo (achados de segurança, código morto, e o roadmap dos próximos
componentes) está em `levantamentos.html` na raiz do repo — abra no navegador para o
detalhe visual. Regras já valendo para qualquer tela nova ou editada:

- **Título de página**: sempre usar `<PageTitle>` (`src/components/PageTitle.tsx`), nunca
  escrever `<h1>` na mão. Props: `title`, `icon?` (um ícone do `lucide-react`), `description?`,
  `className?`. Ele já aplica as classes padrão (`glow-text`, `font-display`, tamanho) — mudar
  o visual do título de todas as telas é editar só esse arquivo.
  ```tsx
  <PageTitle icon={ClipboardList} title="Cadastros" description="Gerencie as opções..." />
  ```
- **Toast**: usar `sonner` (`import { toast } from 'sonner'`) — `toast.success(title, { description })`,
  `toast.error(title, { description })`, ou `toast(title, { description, action: { label, onClick } })`
  para toast com botão de ação. O hook shadcn `@/hooks/use-toast` foi removido do projeto (junto com
  `components/ui/toast.tsx` e `components/ui/toaster.tsx`) — não recriar.
- **Tabelas**: preferir o componente shadcn `@/components/ui/table` em vez de `<table>` cru
  com classes manuais.
- Largura de container (`max-w-*` dentro do `AppLayout`) e o padrão de loading/empty state
  ainda **não** têm componente — continuam ad-hoc até serem endereçados (ver roadmap no
  `levantamentos.html`).

## Deploy

Docker Compose em servidor próprio: `backend` serve o build do frontend e a API na mesma porta (host 1716→3001); `frontend` roda como container nginx separado (host 1717→8080) só quando não é o backend servindo estático. Deploy automático via `.github/workflows/deploy.yml` a cada push em `develop` (SSH + `docker-compose up -d --build`, `.env` recriado a partir de secrets do GitHub Actions). Ver `README-DOCKER.md` para detalhes de execução local dos containers.
