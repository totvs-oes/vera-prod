---
name: verify-changes
description: Passos de verificação a executar antes de reportar qualquer mudança de código como concluída, usando somente comandos que já existem no repositório.
---

# Workflow de verificação

Execute os passos aplicáveis à área alterada. Não invente comandos que não
estejam listados abaixo.

## Frontend (existe)

1. `cd frontend && npm run lint` — ESLint sobre o pacote frontend.
2. `cd frontend && npm run test` — Vitest, execução única.
3. Para um arquivo ou teste específico:
   `cd frontend && npx vitest run path/to/file.test.ts` ou
   `cd frontend && npx vitest run -t "nome do teste"`.

## Backend (existe, limitado)

1. `cd backend && npm run build` — compila TypeScript via `tsc`. Isso
   verifica tipos como efeito colateral da compilação, mas **não** é um
   script de typecheck dedicado — não existe `npm run typecheck` no backend.

## Raiz (existe)

1. `npm run build` — delega para o build do frontend (`vite build`).
2. `npm run lint` — `biome lint src test`.
3. `npm run format` — `biome format --write src test`.
4. `npm run typecheck` — `tsc --noEmit` (tsconfig estrito, `checkJs`, cobre
   `src/**/*.js` e `test/**/*.js`).
5. `npm test` — `node --test test/*.test.js` (test runner nativo do Node.js).
6. `npm run check` — roda lint, typecheck e test em sequência.

Os comandos 2–6 cobrem só `src/` e `test/` na raiz (o pequeno módulo de
cálculo/normalização usado como payload do sistema de feedback) — **não**
validam `frontend/` nem `backend/`, que continuam com seu próprio lint/test
(seção acima) e build (`tsc`) respectivamente.

## Sensors pendentes — não inventar comandos para estes

- **Testes no backend**: não há framework de teste configurado nem script
  `test` em `backend/package.json`. Reporte como pendente em vez de assumir
  Jest/Mocha/Vitest.
- **Lint no backend**: não há configuração de ESLint nem script `lint` em
  `backend/package.json`.
- **Typecheck dedicado em frontend/backend**: nenhum dos dois pacotes tem um
  script `npm run typecheck` isolado (a raiz tem, mas só cobre `src/`/`test/`
  — ver acima). No backend, `npm run build` faz checagem de tipos apenas como
  parte da compilação `tsc`; no frontend, não há script equivalente hoje.

## Quando rodar

Rode os passos aplicáveis antes de declarar qualquer tarefa de código
concluída. Para mudanças em regras de cálculo (RPA, IA ou IRR/NPV do business
case), siga também `.agents/skills/add-calculation-case/SKILL.md` antes desta
verificação.
