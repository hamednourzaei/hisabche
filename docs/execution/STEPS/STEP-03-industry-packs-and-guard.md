# S3: Industry Pack schema + 67 packs + completeness guard

- **Goal:** S3: Industry Pack schema + 67 packs + completeness guard
- **Real files/packages to touch:** packages/validation/src/schemas/industry-profiles.ts, packages/ui-contract/src/business-types.ts, scripts/lifecycle/check-capability-completeness.ts, package.json
- **Concrete code tasks:** Extend industry-profiles data with pack schema fields (synonyms_fa/af/en, dna_defaults, capability_defaults/exclusions, primary_action, etc.) and build scripts/lifecycle/check-capability-completeness.ts implementing gates 3.8(a)-(f).
- **Done-when:** pnpm lifecycle:check runs in seconds and reports exact gate pass/fail for all 67 packs.
