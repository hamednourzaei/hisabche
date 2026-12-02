# Checkpoint 1 — Owner Decisions (Batched with Conservative Defaults)

Per **R8**, work continues immediately using conservative, reversible defaults:

| ID      | Topic                                    | Options                | Recommended Reversible Default                                                                                  | Status                                   |
| ------- | ---------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `OD-01` | Density default on pointer vs touch      | Compact vs Comfortable | **Pointer (`1024px+`) = Comfortable/Compact toggle; Touch (`<768px` / `pointer: coarse`) = ≥44px/48px targets** | `NEEDS_OWNER_DECISION` (default applied) |
| `OD-02` | Legacy hex/palette enforcement in ESLint | Warn vs Error          | **Error on new/refactored UI files; non-blocking report for PDF/receipt HTML templates**                        | `NEEDS_OWNER_DECISION` (default applied) |
| `OD-03` | `/ui-lab` route visibility               | Dev-only vs Auth-gated | **Auth-gated route `/ui-lab` in both `apps/web` and `packages/app-shell` (zero public SEO exposure)**           | `NEEDS_OWNER_DECISION` (default applied) |
