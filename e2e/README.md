# E2E tests (pilot readiness)

Playwright scripts used for the full-cycle test before the 250-junior pilot (2026-12-23). Results and bugs: `.squad/plans/release-e2e-test/results/`.

These are not a CI suite yet: they run against the **dev API** and depend on the E2E data created in Phase 0–2 (path 8, challenge 2, collaboration 2, enrolment ids 6 and 7, plan 5). They fail once that data is deleted.

## Setup

1. `pnpm install`, then `pnpm exec playwright install chromium`.
2. Create `.env.e2e.local` in the repo root (gitignored, never commit it):

   ```
   E2E_API_URL=https://dev-api.sawiha.com
   E2E_ADMIN_EMAIL=...
   E2E_ADMIN_PASSWORD=...
   E2E_PASSWORD=...            # password of the E2E accounts below
   E2E_PM_EMAIL=...
   E2E_CONTRIBUTOR_EMAIL=...
   E2E_JUNIOR_SEATED_EMAIL=...
   E2E_JUNIOR_UNSEATED_EMAIL=...
   ```

   Never point it at production.

3. Build and start the app on port 3000: `pnpm build && pnpm start`.

## Run

```bash
pnpm exec playwright test -c e2e/playwright.config.ts e2e/phase8/regress.spec.ts   # re-check the pilot fixes (~1 min)
pnpm exec playwright test -c e2e/playwright.config.ts e2e/phase0/02-smoke.spec.ts  # crawl every page per role
```

In Git Bash, `export MSYS_NO_PATHCONV=1` first, or `/api/...` arguments get rewritten into Windows paths.

Each case writes `e2e/.output/<phase>/cases.json` (and a screenshot on failure). `e2e/.output/` is gitignored.

## Layout

| Folder                | What                                                                                                      |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| `lib/`                | Env, login (UI and API), case recording, form autofill                                                    |
| `phase0/` … `phase7/` | One folder per test phase (accounts, auth, content, PM, checkout, billing, junior journey, cross-cutting) |
| `phase8/`             | Regression for the fixes on `fix/e2e-pilot-bugs`                                                          |
| `tools/`              | Helpers, not tests: page snapshots (`probe`), timing, network log, client-side navigation                 |

Some specs change data (join paths, submit missions, create tasks, pay with Stripe test cards). Only run them on E2E accounts and E2E data.
