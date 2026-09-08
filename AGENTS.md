# AGENTS.md

Guia para agentes de código trabalhando neste repositório.

## Produto

**V.E.R.A** — plataforma de gestão comercial e automações (RPA/IA): pipeline de vendas (Kanban),
reuniões, calculadora de viabilidade (ROI/payback/TIR via Newton-Raphson para RPA e IA), painel
executivo, business case e geração de propostas comerciais (PPTX/DOCX/PDF).

## Estrutura

Monorepo: `frontend/` (React+Vite, ESM) e `backend/` (Express+TypeScript, CommonJS) como pacotes
independentes. `package.json` raiz só orquestra os dois via `concurrently` — não adicione
dependências de aplicação nele.

- `frontend/src/`: `components/{ai,bc,dashboard,pipeline,rpa,ui}`, `context/`, `data/`, `hooks/`,
  `lib/`, `pages/`, `test/`, `types/`, `utils/`.
- `backend/src/`: `middleware/`, `routes/` (`admin`, `aiChat`, `auth`, `businessCases`,
  `clientComments`, `clients`, `estimates`, `lookup`, `pipeline`, `roles`, `settings`, `users`),
  `utils/`.
- `src/` e `test/` na raiz: pequeno módulo JS (com JSDoc) e seus testes, usados como payload do
  sistema de feedback da raiz (biome + tsc + `node --test`) — não fazem parte do produto V.E.R.A.
- Outros arquivos na raiz: `docker-compose.yml`, `vercel.json`, `.env.example`, `.github/`
  (`deploy.yml`, `ci.yml`), `levantamentos.html` (levantamento de padronização de UI),
  `gerar-exemplo-pptx.mjs` (script solto, ESM por extensão apesar de a raiz não ter
  `"type": "module"`).

## Comandos

Raiz: `npm run install:all` | `dev` | `dev:frontend` | `dev:backend` | `build` | `lint` | `format` |
`typecheck` | `test` | `check` (lint+typecheck+test; cobre só `src/`/`test/` da raiz).
Frontend: `npm run lint` | `test` | `test:watch` | `npx vitest run <arquivo>` | `npx vitest run -t "nome"`.
Backend: `npm run dev` | `build` (tsc) | `start` (node dist/index.js).

Backend **não** tem testes nem lint configurados — não presuma esses comandos. Detalhes e escopo
de cada comando: `.agents/workflows/verify-changes.md`.

## Invariantes de domínio

- Telas protegidas: registrar a chave em `SCREENS` (`frontend/src/types/permissions.ts`) antes de
  usar `<ProtectedRoute screen="...">` em `App.tsx`.
- Permissão por tela é checada nos dois lados: frontend (UX) e backend, via
  `hasScreenPermission()` (`backend/src/utils/permissions.ts`, tabela `role_permissions`). A
  checagem de UI não é suficiente sozinha.
- `role admin` faz bypass total de permissões por tela — comportamento intencional, não corrigir
  sem pedido explícito.
- Auth via JWT, guardado em `localStorage`, reidratado via `GET /api/auth/me`.
- Toda chamada HTTP do frontend passa por `frontend/src/lib/api.ts` — nunca `fetch` solto em
  componente.
- Cálculo financeiro puro em `lib/rpa-calculator.ts` / `lib/ai-calculator.ts`; geração de
  propostas em `lib/proposal-generators.ts` (reaproveita os resultados dessas calculadoras).
- Uploads grandes de template (Word/PPTX) usam endpoints `/chunk` (limite de 4.5MB da Vercel).

## Política de dependências em runtime

- Backend: sem ORM — SQL cru sobre um único `Pool` do `pg` (`backend/src/db.ts`). Não adicionar
  ORM.
- Backend é CommonJS (`tsconfig.json` com `module: commonjs`); frontend é ESM
  (`"type": "module"`). Não misturar suposições de formato entre os dois pacotes.
- Validação de formulário no frontend: usar `react-hook-form` + `zod` (`@hookform/resolvers`), já
  presentes — não introduzir lib concorrente.
- Toast: só `sonner`. Não recriar `@/hooks/use-toast` ou `components/ui/toast(er).tsx` (removidos
  de propósito).
- Título de página: sempre `<PageTitle>`, nunca `<h1>` manual.
- Dependências de aplicação vão em `frontend/package.json` ou `backend/package.json`, nunca na
  raiz.

## Limites de segurança

- `JWT_SECRET` e `AI_API_KEY` só existem no backend (via `backend/.env`) — nunca expor no
  frontend, em logs ou em código commitado.
- `AI_API_KEY` só é usada pelo proxy `backend/src/routes/aiChat.ts`; frontend nunca chama a API de
  IA diretamente.
- CORS restrito por `FRONTEND_URL` — não abrir para `*`.
- Não commitar `.env` real nem segredos; usar `.env.example` como referência.
- Não fazer deploy manual fora do fluxo de `.github/workflows/deploy.yml` (push em `develop`) sem
  confirmação explícita.
- Não executar git destrutivo (`reset --hard`, `push --force`) nem commitar sem pedido explícito.

## Critérios de conclusão

- [ ] Nova tela protegida: chave registrada em `SCREENS` antes da rota.
- [ ] Nova chamada ao backend: função `api*` em `lib/api.ts`, não `fetch` solto.
- [ ] Toast novo via `sonner`; título de página via `<PageTitle>`.
- [ ] Nenhum segredo exposto ou commitado.
- [ ] `hasScreenPermission` e bypass de `admin` preservados se o backend foi alterado.
- [ ] Comandos de validação usados são os listados em "Comandos" (nenhum inventado).
- [ ] Nenhuma ação da seção "Limites de segurança" feita sem confirmação explícita.
