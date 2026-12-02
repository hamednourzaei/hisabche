# Online / Offline & Data Residency Verification

> **Last Verified Commit:** `23e78bed` | **Date:** `2026-12-02`  
> Canonical Architecture: `@hisabche/local-engine` + `@hisabche/sync` + `@hisabche/app-shell`. Single sync engine preserved (no Redis/Prisma/second engine).

---

## 1. Endpoint Offline Coverage (`OFFLINE_ENDPOINT_MATRIX`)

Inspected directly from `packages/validation/src/schemas/offline-endpoint-matrix.ts`:

- **Total Entries:** `756`
- **Available Offline (`available`):** `233` (`30.8%`)
- **Online Required (`online_required`):** `500` (`66.1%`)
- **Not Supported Offline (`not_supported`):** `23` (`3.0%`)

This proves why `15/22` canonical engines remain `offlineStatus: 'partial'`: core sales, purchasing, ledger, pricing, deposits, payroll, and vertical ops work offline, while confirmation-heavy, multi-party, or intelligence endpoints require online connectivity.

---

## 2. Verified Offline & Sync Invariants

| Area                                          | Source Implementation                                                                                      | Test Evidence                                                                    | Result                                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Durable Outbox & Transactional Local Write    | `packages/sync/src/durable-outbox-and-fallback.ts`, `packages/local-engine/src/sync/sync-state-machine.ts` | `durable-outbox.test.ts`, `outbox-single-pusher.test.ts`, `outbox-owner.test.ts` | `IMPLEMENTED_AND_VERIFIED`                                                             |
| HSB Wire Codec & Stream Client                | `packages/sync/src/`                                                                                       | `pnpm --filter @hisabche/sync test` (`3/3` files, `42/42` tests, exit `0`)       | `IMPLEMENTED_AND_VERIFIED`                                                             |
| Per-Aggregate Quarantine & Chaos Resilience   | `packages/local-engine/src/`, `residency-lifecycle.ts`                                                     | `sync-poison-pill.test.ts` (`4/4`), `sync-chaos.test.ts` (`6/6`)                 | `IMPLEMENTED_AND_VERIFIED`                                                             |
| Residency Lifecycle (`CLOUD <-> DEVICE`)      | `packages/validation/src/schemas/residency-lifecycle.ts`                                                   | `v11-architecture-acceptance.test.ts` (`6/6`)                                    | `IMPLEMENTED_AND_VERIFIED` (contract)                                                  |
| Checksummed Backup & Atomic Restore           | `packages/local-engine/src/export/{exporter,restore,checksum}.ts`                                          | `restore.test.ts` (`5/5`), `restore-route.test.ts` (`6/6`)                       | `IMPLEMENTED_AND_VERIFIED`                                                             |
| OS Keystore & Fail-Closed DB Encryption       | `apps/desktop/electron/main/db/database.ts`, `secure-store.ts`                                             | `encryption-init.test.ts`, `secure-store-survives-update.test.ts` (Desktop Jest) | `IMPLEMENTED_AND_VERIFIED`                                                             |
| Physical Multi-Device Reconnect & Conflict UI | `packages/app-shell/src/features/sync/`                                                                    | `sync-scenarios.test.ts` (Jest)                                                  | `IMPLEMENTED_NOT_VERIFIED + BLOCKED_EXTERNAL` (no physical Windows/Android device E2E) |
