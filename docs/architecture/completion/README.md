# Hisabche Living Completion Source of Truth

> **Canonical Status Reference** (`last_verified_commit`: `23e78bed`, `last_verified_date`: `2026-12-02`).  
> This directory is the single permanent source of truth for Hisabche's actual implementation and verification state. It does **not** replace original specifications (`docs/target/TARGET-STATE-67-SPEC.md`, `docs/prompts/misionv3.md`) or surface registries (`docs/registry/INDEX.md`).

---

## 1. Purpose & How Future Agents Must Use This System

1. **Read before work:** Read `README.md`, `IMPLEMENTATION-STATUS.md`, `NEXT-ACTIONS.md`, and **only** the specific matrix/verification doc relevant to your task.
2. **No full-repo re-audits:** Do not re-audit the entire repository just to understand completion state. Inspect only the code and tests directly related to your change.
3. **Update in the same task:** Any code change affecting a registered requirement, industry, engine, UI interaction, sync flow, or security guard MUST update the corresponding record here in the same task.
4. **Source precedence:** When docs and code disagree, trust:
   1. Current executable source code
   2. Executed automated tests & integration runs (with exit code)
   3. Database schema, migrations, constraints & SQL verification
   4. API & UI contracts
   5. Architecture/product specs
   6. Historical reports & progress logs (never authoritative alone)

---

## 2. Four-State Completion Model

Every requirement uses **exactly one** primary implementation state:

| State                      | Meaning                                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `IMPLEMENTED_AND_VERIFIED` | Code exists, is wired into the real app flow, and relevant tests/checks (including failure & permission cases) were executed and passed.    |
| `IMPLEMENTED_NOT_VERIFIED` | Relevant code exists and appears connected, but sufficient execution, integration, device, or live verification is missing.                 |
| `PARTIALLY_IMPLEMENTED`    | Some required behaviors exist, but others are missing (or only a subset of industries, platforms, offline endpoints, or roles is complete). |
| `NOT_IMPLEMENTED`          | Required implementation does not exist or does not provide the required behavior.                                                           |

### Verification Blockers (Tracked Separately)

Never use blocker labels to hide the implementation state (e.g., `IMPLEMENTED_NOT_VERIFIED + BLOCKED_EXTERNAL`):

- `BLOCKED_EXTERNAL`: Requires external service/credentials (live Supabase DDL, live payment gateway, SMTP/SMS provider) or physical Windows/Android device E2E.
- `NEEDS_OWNER_DECISION`: Requires an explicit product/business decision by the owner.
- `UNVERIFIED`: Evidence is currently insufficient or not yet executed.

---

## 3. Evidence & Freshness Rules

- A requirement CANNOT be marked `IMPLEMENTED_AND_VERIFIED` from a TypeScript type, Zod schema, registry entry, generated pack, mocked test, or previous agent's summary alone.
- Every verified entry must cite: exact file/symbol, route/UI entry point, test file, executed command, exit code, result, platform scope, and known limitations.
- Every modified record must carry `last_verified_commit`, `verification_date`, and honest remaining limitations.

---

## 4. Document Map

| Document                                                             | Scope                                                                                |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [README.md](./README.md)                                             | Governance, status definitions, evidence rules, maintenance contract                 |
| [MASTER-REQUIREMENTS-REGISTER.md](./MASTER-REQUIREMENTS-REGISTER.md) | Stable-ID inventory of all discovered requirements                                   |
| [IMPLEMENTATION-STATUS.md](./IMPLEMENTATION-STATUS.md)               | Per-requirement status, blockers, and gaps                                           |
| [INDUSTRY-COMPLETION-MATRIX.md](./INDUSTRY-COMPLETION-MATRIX.md)     | All 67 canonical industries from `INDUSTRY_KEYS`                                     |
| [ENGINE-INTEGRATION-MATRIX.md](./ENGINE-INTEGRATION-MATRIX.md)       | 22 canonical engines + 12 cores + 10 ERP + 10 engagement clusters                    |
| [INTERACTION-COMPLETION.md](./INTERACTION-COMPLETION.md)             | Interaction Atlas, `ui-actions.md`, `V108-DEF-R2-001..005`, `duplicates-register.md` |
| [ONLINE-OFFLINE-VERIFICATION.md](./ONLINE-OFFLINE-VERIFICATION.md)   | Local engine, outbox/sync, conflicts, residency, backup/restore                      |
| [SECURITY-VERIFICATION.md](./SECURITY-VERIFICATION.md)               | Tenant isolation, RBAC, RLS, public portal tokens, device security                   |
| [PLATFORM-VERIFICATION.md](./PLATFORM-VERIFICATION.md)               | Separate evidence for Web, Windows Electron, Android, Backend, DB                    |
| [PRODUCTION-READINESS.md](./PRODUCTION-READINESS.md)                 | Mandatory release gates and honest production verdict                                |
| [NEXT-ACTIONS.md](./NEXT-ACTIONS.md)                                 | Unfinished work ordered by severity and dependency                                   |
| [EVIDENCE-INDEX.md](./EVIDENCE-INDEX.md)                             | Reproducible commands, exit codes, and test/build artifacts                          |

---

## 5. Continuous Maintenance Contract

1. Identify affected `REQ-*` IDs before editing.
2. Keep source-to-requirement mapping accurate during implementation.
3. Run relevant tests after editing.
4. Update affected completion docs, `NEXT-ACTIONS.md`, and `EVIDENCE-INDEX.md` in the same task.
5. Run consistency validation: `node scripts/lifecycle/check-completion-docs.mjs` (or `pnpm registry:check` / `pnpm lifecycle:check`).
