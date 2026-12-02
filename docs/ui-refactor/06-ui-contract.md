# Phase 3 — Target UI Contract (`@hisabche/design-tokens` + `@hisabche/ui` + `@hisabche/app-shell`)

## 1. DTCG Token Architecture (`packages/design-tokens/src/dtcg.tokens.json`)

- **Primitive -> Semantic -> Component** layers in W3C DTCG format (`$value`, `$type`).
- **Themes:** Dark-first Emerald/Teal (`#101820` base, `165 75% 51%` primary) + Light theme (`parity.test.ts` verified against `globals.css`).
- **Density Modes:**
  - `touch` (`<768px` / `pointer: coarse`): interactive targets `>= 44px` (`>= 48px` on phone).
  - `comfortable` (default desktop): `40px` inputs, `36px–40px` buttons.
  - `compact` (pointer-only power-user density): `32px–36px` rows.

## 2. ONE Cross-Platform Shell

- **Phone (`<768px`):** Bottom navigation + drawer (`MobileDrawer`), 0 horizontal scroll at `360px`, overflow menu beyond 3rd secondary action.
- **Tablet (`768px–1023px`):** Collapsible rail / drawer.
- **Desktop (`1024px–1919px`):** Full logical-start sidebar (`240px`) + `TopNav` (`40px–56px`).
- **Ultra-wide (`>=1920px`):** Max content width (`max-w-[1600px]`) + contextual side panel.

## 3. Canonical Page Templates & 12 Component States

- **8 Templates:** `Hub`, `List`, `Detail`, `Form/Wizard`, `Report`, `Settings`, `Dashboard`, `Assistant`.
- **12 Documented States:** `default`, `hover` (pointer-only), `focus-visible`, `active`, `disabled`, `loading`, `error`, `empty`, `read-only`, `offline`, `sync-pending`, `permission-denied`.
- **Living Gallery Route:** `/ui-lab` (rendered in both `apps/web` and `packages/app-shell`).
