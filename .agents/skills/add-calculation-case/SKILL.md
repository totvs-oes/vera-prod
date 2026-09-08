---
name: add-calculation-case
description: Use when adding or changing a scored option, weight, or formula in the RPA/AI viability calculators or the business-case IRR/NPV/payback logic.
---

# Add or change a calculation rule

Repeatable process for touching the viability-calculation domain: RPA/AI
scoring (`frontend/src/lib/rpa-calculator.ts`,
`frontend/src/lib/ai-calculator.ts`) and business-case NPV/IRR/payback
(`frontend/src/hooks/useCalculations.ts`).

## Process

1. **Locate the calculation home.** RPA scoring lives in
   `rpa-calculator.ts`; AI scoring lives in `ai-calculator.ts` (mirrors RPA
   and re-exports several shared `*_OPTIONS` arrays); NPV/IRR/payback live in
   `useCalculations.ts`.
2. **Add or edit the option.** Extend the relevant `*_OPTIONS` array with a
   `{ value, label }` pair (add a numeric weight field, e.g. `fator`, when
   the dimension is quantitative like `FREQUENCIA_OPTIONS`). Keep `value` a
   stable machine key — it is persisted/consumed elsewhere, don't repurpose
   an existing one.
3. **Extend the input contract.** Add the new field to `RPAInputs`/`AIInputs`
   and give it a sane default in `DEFAULT_RPA_INPUTS`/`DEFAULT_AI_INPUTS` so
   existing forms never start with an `undefined` value.
4. **Wire it into the math.** Update `calculateRPA`/`calculateAI` (or the
   cash-flow assembly in `useCalculations.ts`) to consume the new
   option/weight, following the existing weighted-sum/aggregation pattern
   already used for that dimension — don't introduce a second style of
   scoring.
5. **Extend the output contract only if needed.** Add a field to
   `RPAResults`/`AIResults` only when the change produces a new number to
   show; don't grow the interface for internal-only intermediates.
6. **Surface it in the UI.** Add the field to the matching form component
   (`components/rpa/*` or `components/ai/*`) and to the calc-memory viewer
   (`CalcMemory.tsx`, `VplMemoriaModal.tsx`, or `MemoriaTab.tsx`) so the
   formula stays auditable to the user — calc memory is a first-class
   feature of this product, not optional documentation.
7. **Check downstream consumers.** `frontend/src/lib/proposal-generators.ts`
   destructures `RPAResults`/`AIResults` directly to build PPTX/DOCX/PDF
   content — confirm it still reads the fields you renamed or removed.

## Edge cases to check

- **Zero/near-zero denominators** — fields like `qtdColaboradores`,
  `custoTotalMensal`, or a frequency `fator` are used as divisors; confirm no
  `NaN`/`Infinity` reaches `RPAResults`/`AIResults`.
- **Non-convergent IRR** — `calculateIRR` (`useCalculations.ts`) returns
  `null` after 1000 Newton-Raphson iterations, when the derivative is
  effectively `0`, or when the rate becomes `NaN`/non-finite. Any new
  cash-flow rule must keep feeding finite numbers into `annualCFs`; the UI
  already renders "Não convergiu" for `null` (`VplMemoriaModal.tsx`,
  `MemoriaTab.tsx`) — preserve that contract rather than special-casing
  around it.
- **All-positive or all-negative annual cash flows** make IRR meaningless or
  non-convergent — sanity-check that your change doesn't flip that sign
  pattern unexpectedly.
- **Payback never triggers** — `paybackMonths` is the first month where
  `cumulativeCashFlow > 0`; a rule that never lets cash flow turn positive
  must leave `paybackMonths`/`paybackYears` as `null`, never `0` or
  `Infinity`.

## Verification

There is no dedicated test suite for these calculators today (see
`.agents/workflows/verify-changes.md` — unit tests for calculation logic are
a pending sensor). Until that exists, verify manually:

- Add a throwaway test and run it with `npx vitest run <path>` (from
  `frontend/`) covering the new option and at least one edge case above.
- Run `npm run dev:frontend` (from repo root) or `npm run dev` (from
  `frontend/`) and exercise the calculator UI with boundary inputs (zero,
  minimum option, maximum option); confirm the calc-memory panel shows the
  updated formula and a finite result.
- Run `npm run lint` (from `frontend/`) on the touched files.
