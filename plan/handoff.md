# Agent Handoff Guide

## How to Resume
1. Read all files in `~/Projects/plan/`: `progress.md`, `requirements-checklist.md`, `implementation-plan.md`, `technical-decisions.md`, `testing-plan.md`.
2. Inspect `~/Projects/smart-glossary/` (branch `dev`, commit `da91589`).
3. Always use `mise exec node@26 -- <cmd>` (global Node is `21.7.3`, backend requires `>=22.0.0`).
4. Do **not** run destructive DB commands (`prisma migrate reset`). Database schema on Neon is already up to date (8 migrations).

## Last Completed Phase
- **Phase 1–3:** Project cloned, env configured from owner's zip (`backend/.env`, `frontend/.env.example`, `frontend/AGENTS.md`), Prisma generated, DB verified, dev servers running (`:4000` and `:3000`), baseline tests run, documentation created.

## Exact Next Steps
1. Read `~/Projects/smart-glossary/frontend/src/components/customer/customer-catalogue.test.tsx` (around line 253) and `customer-catalogue.tsx`, fix the failing out-of-stock visibility test.
2. Verify `qr-pickup.service.ts` enforces 1-hour expiry and manual order ID verification.
3. Run `npm test`, `npm run type-check`, and `npm run lint` in `frontend/` and `backend/`.
4. Update `progress.md`, `requirements-checklist.md`, and this file.

## Important Notes
- `backend/.env` is gitignored and contains live credentials — never log or commit its contents.
- `~/Projects/Smart_Glossary.zip` was intentionally kept because its `.git/` contains 1 unpushed commit on `feature/customer-review` (`488f9a5`).
