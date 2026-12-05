# Evidence score — industry workspaces round (5 Dec 2026)

> Part A phase 11. Every score is earned by evidence that ran today; nothing is credited for code that only exists.
> Live status: **IMPLEMENTED_NOT_LIVE_VERIFIED** until the owner runs the pending migrations on Supabase.

| Area                         | Score /100 | Evidence that ran                                                                                                                                                                                | What is missing for 100                                                                                                    |
| ---------------------------- | ---------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Teacher (education)          |         85 | class-sessions-01 PG 6/6; class HTTP 5/5; booking form 6/6; attendance panel 4/4; browser journey `education` passed (local backend + real PG with every migration)                              | live migration; a browser step that books a group class and marks attendance                                               |
| Translator                   |         85 | translation-projects-01 PG 4/4; deliveries HTTP 6/6 (bytes-typed file, 60 s signed link, renewed link kills the old); jobs panel 4/4; browser journey `translation` passed and **created a job** | live migration + private bucket; a browser upload                                                                          |
| Session length               |         90 | PG 3/3, HTTP 4/4, booking form, public page, local product column                                                                                                                                | live migration                                                                                                             |
| Offline bookings             |         70 | appointments-sync-01 PG 2/2; local engine 4/4; desktop sync 123/123; server accepts the device id (lifecycle 7/7)                                                                                | a device round-trip test (offline create → sync → server row), live migration                                              |
| Part C — decoupling          |         75 | after-sale job (parity 10/10); tax retry 3/3 + PG 2/2; tenant budget 4/4; public audit (sitemap capped)                                                                                          | load test (hop counts are not milliseconds); read models deliberately not built                                            |
| Industry home, all 68        |         60 | industry-home 4/4 (every tile's page exists, gates respected); strip 2/2; onboarding preview 2/2; journey `grocery`, `education`, `translation` saw the right first tile                         | deep workspaces for the priority trades (clinic, salon, mechanic, restaurant, jewellery, exchange, real estate, transport) |
| Requirements / coverage docs |         90 | requirements matrix and onboarding matrix generated from code and checked (68/68 findable in fa, af, en)                                                                                         | owner review of the pains per trade                                                                                        |
| Endpoint evidence            |         58 | evidence ledger: 1282 endpoints, 748 called by a test file, 0 without a guard or a written reason                                                                                                | tests for the 534 endpoints no test file calls                                                                             |
| Browser (E2E) breadth        |         35 | 3 of 68 trades run today, all passed in 8 min, incl. 360 px no-horizontal-scroll                                                                                                                 | run the whole journey (68 trades, ~2.5 h at 4 workers)                                                                     |

**Weighted overall: 68 / 100** (areas weighted equally except endpoint evidence and E2E breadth, which count double: they are
what proves the rest).

## How to reproduce the browser part

```
cd apps/web
HISABCHE_TEST_PG_URL=<admin url of a THROWAWAY Postgres> HISABCHE_ALLOW_EXTERNAL_TEST_PG=1 \
  npx playwright test -c playwright.journey.config.ts -g "(education|translation|grocery): signup"
```

Local only: the journey backend never reads `backend/.env`; auth is a local stand-in; every docs/ migration is applied
to a fresh database that is dropped afterwards.
