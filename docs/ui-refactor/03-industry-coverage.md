# Phase 2 — 67-Industry Isolation & UI Coverage

> Authoritative source: `packages/validation/src/schemas/industry-profiles.ts` (`INDUSTRY_KEYS`, 67 industries).
> Automated proof: `packages/validation/src/__tests__/industry-isolation-67.test.ts` and `packages/ui/src/__tests__/industry-isolation-ui.test.tsx` (72/72 tests passed).

## Isolation Rules Verified

1. **Mechanic (`auto_repair`)**: sees repair tickets, vehicle fitment, service bays; **does NOT** see exchange-office currency spreads, restaurant table service, or pharmacy expiry/batch dispensary.
2. **Pharmacy (`pharmacy`)**: sees batch/expiry/lot tracking, dosage/prescription workflows; **does NOT** see restaurant kitchen/table workflows or construction retainage.
3. **Restaurant (`restaurant`)**: sees table service, kitchen/menu items; `recipe_bom` is `REQUESTED`-only (not enabled), blocked by `requireProfileCapability` (`403 CAPABILITY_NOT_ENABLED`).
4. **Exchange Office (`exchange`)**: sees multi-currency rates, spreads, transfers; **does NOT** see manufacturing BOM or salon appointments.
5. **Gold & Jewelry (`gold_jewelry`)**: sees `XAU` gram basis, making charges, metal rates; **does NOT** see agriculture/freight workflows.

## 67-Industry Assessment Summary

All 67 industries map onto the Universal Core + capability flags in `INDUSTRY_PROFILES` without siloed UI forks. Every hub reads `useBusinessCapabilities()` / `useOperationalDna()` and suppresses unauthorized or out-of-industry panels (`0` mount, `0` API requests).
