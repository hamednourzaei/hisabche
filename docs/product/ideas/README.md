# Per-idea specs (`docs/product/ideas/`)

- **pinned_commit:** `5d5e5e06`
- **pinned_date:** `2026-12-03`
- **status:** one spec exists — `116-operational-calendar.md` (Wave C, core C5,
  `IMPLEMENTED_NOT_VERIFIED`). §8 of the execution prompt is still unsigned, so
  no spec is written ahead of its own wave.

Written so far:

| File                          | Idea                                         | Wave | Status                     |
| ----------------------------- | -------------------------------------------- | ---- | -------------------------- |
| `116-operational-calendar.md` | 116 (C5, with 132 · 33 · 47 · 64 → 249, 267) | C    | `IMPLEMENTED_NOT_VERIFIED` |

A spec is written **when its wave is signed**, one file per executed idea:

```text
docs/product/ideas/NNN-<slug>.md        e.g. 101-invoice-quotes-tab.md
```

The number is the catalog ID, exactly as it appears in
`docs/product/IDEA-LEDGER.md`. A merged ID (203, 208, 223, …) never gets a file:
its work lands in the canonical target's file.

## Template

```markdown
# NNN — <title>

- **wave:** A | B | C | D | E1..E7
- **status:** NOT_IMPLEMENTED | PLANNED | IMPLEMENTED_NOT_VERIFIED | VERIFIED_COMPLETE | BLOCKED | NEEDS_OWNER_DECISION
- **pinned_commit:** <sha at last update>
- **pinned_date:** <yyyy-mm-dd>

## 1. Attachment (compression rule §0)

- **Core (§2):** <engine or C-core> — files it already owns: `<path>`
- **Surface (§3):** </dashboard | /invoices | ...> — where it appears: tab / view / column / field / action
- **Why not a new engine:** <one sentence, or NEEDS_OWNER_DECISION + justification>
- **Why not a new top-level surface:** <one sentence>

## 2. Scope

- **Backend:** <routes, service, domain functions>
- **Validation:** <schema names in packages/validation>
- **API hooks:** <packages/api hooks>
- **UI:** <packages/ui components touched>
- **i18n:** <keys added to fa/af/en>
- **Offline:** <outbox / local-engine / not needed + why>
- **Gating:** <profileAllowsCapability key, default OFF, API + Local Engine + UI>

## 3. Acceptance (§6)

- [ ] core reuse — paths above, no parallel component family
- [ ] UI compression — inside the named surface
- [ ] gating in API + Local Engine + UI, server authoritative
- [ ] unit + HTTP on real PostgreSQL 17 (engine version printed)
- [ ] tenancy (`workspace_id`) + permission tests
- [ ] no weakened assertions; every skip has a written reason
- [ ] evidence in `e2e-evidence/NNN/` (360 / 768 / 1366 px)
- [ ] `fa`/`af`/`en` in the same change
- [ ] offline behaviour proven where the industry needs it

## 4. Evidence

| Command | Result | Date |
| ------- | ------ | ---- |
| ...     | ...    | ...  |

## 5. Not done / blocked

<explicit list; never "almost done">
```

## Status ladder

`NOT_IMPLEMENTED → PLANNED → IMPLEMENTED_NOT_VERIFIED → VERIFIED_COMPLETE`

`BLOCKED` and `NEEDS_OWNER_DECISION` branch off the ladder. A claim never climbs
higher than its evidence. `PLANNED` means a spec exists; it does not mean code
exists.
