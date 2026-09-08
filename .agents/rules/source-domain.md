---
description: Regras de domínio e arquitetura para o código-fonte de frontend e backend — permissões por tela, camada única de API, SQL cru sem ORM e calculadoras financeiras. Carregada apenas ao editar arquivos dentro de src/**.
globs:
  - "frontend/src/**"
  - "backend/src/**"
alwaysApply: false
---

# Regras de domínio — código-fonte

- Toda tela protegida deve ter sua chave registrada em `SCREENS`
  (`frontend/src/types/permissions.ts`) antes de ser usada em
  `<ProtectedRoute screen="...">` (`frontend/src/App.tsx`).
- Permissão por tela é checada nos dois lados: frontend (UX) e backend, via
  `hasScreenPermission()` (`backend/src/utils/permissions.ts`, tabela
  `role_permissions`). Nunca trate a checagem de UI como suficiente sozinha.
- Usuário com `role = admin` faz bypass total de permissões por tela — é
  comportamento intencional do produto, não um bug a corrigir.
- Autenticação é via JWT guardado em `localStorage`
  (`frontend/src/context/AuthContext.tsx`), reidratado via `GET /api/auth/me`.
- Toda chamada HTTP do frontend ao backend passa por `frontend/src/lib/api.ts`
  — não adicionar `fetch` solto dentro de componentes.
- Backend não usa ORM: SQL cru sobre um único `Pool` do `pg`
  (`backend/src/db.ts`), compartilhado por todas as rotas em
  `backend/src/routes/*`. Cada rota valida sua própria entrada antes de montar
  a query.
- Uploads de templates grandes (Word/PPTX) usam endpoints `/chunk`
  (`backend/src/routes/settings.ts`) para respeitar o limite de 4.5MB de
  corpo de requisição da Vercel.
- Cálculo financeiro é feito em funções puras: `frontend/src/lib/rpa-calculator.ts`
  e `frontend/src/lib/ai-calculator.ts` (scoring por opções ponderadas), e
  `frontend/src/hooks/useCalculations.ts` (`calculateIRR`, Newton-Raphson —
  retorna `null` quando não converge). Não misturar lógica de UI nessas
  funções.
- `frontend/src/lib/proposal-generators.ts` reaproveita literalmente os
  resultados dessas calculadoras para gerar PPTX/DOCX/PDF — mudanças nos
  tipos `RPAResults`/`AIResults` podem quebrar essa geração silenciosamente.
- Toast só via `sonner` — não recriar `@/hooks/use-toast` nem
  `components/ui/toast(er).tsx` (removidos de propósito).
- Título de página sempre via `<PageTitle>` — nunca `<h1>` manual.
