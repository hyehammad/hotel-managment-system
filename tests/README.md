# AURELMONT HOUSE — Automated QA Test Suite

## Directory Structure

- `tests/setup/vitest.setup.ts` — Global Testing Library & DOM cleanup setup.
- `tests/unit/` — Fast unit & `fast-check` property-based tests (pure functions, validation, rate limiting, formatting).
- `tests/component/` — React Testing Library component tests (`jsdom`).
- `tests/integration/` — Server Action, API contract, and RBAC integration tests (isolated Staging/Test DB only).
- `tests/e2e/` — Playwright browser E2E, accessibility (`a11y.spec.ts`), and workflow specs (`01`–`05`).

## Isolated Test Database Strategy

- **Never** run integration or E2E mutations against Production (`53744`).
- Reuse `tests/e2e/fixtures/staging-db.ts` (`E2E_DATABASE_URL` in `.env.test.local`, port `45488`) and `tests/e2e/fixtures/safe-cleanup.ts` so all synthetic test records use `TEST-` prefixes and cleanup only touches synthetic test data.

## Commands

- **TypeScript check**: `npx tsc --noEmit`
- **Unit & component tests**: `npm run test:unit`
- **Watch mode**: `npm run test:unit:watch`
- **Full static + unit QA gate**: `npm run test:qa`
- **Playwright E2E suite**: `npm run test:e2e`
- **Playwright accessibility audit**: `npm run test:a11y`
