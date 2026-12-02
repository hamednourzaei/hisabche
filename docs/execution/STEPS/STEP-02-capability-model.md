# S2: Capability model + 12 cores + 15 flags + Country Pack

- **Goal:** S2: Capability model + 12 cores + 15 flags + Country Pack
- **Real files/packages to touch:** packages/validation/src/schemas/business-capabilities.ts, packages/validation/src/schemas/operational-dna.ts, packages/validation/src/schemas/industry-profiles.ts, backend/src/middleware/authorize.middleware.ts
- **Concrete code tasks:** Register C1..C12 cores and 15 feature flags in business-capabilities.ts; extend resolver to compute closure(DNAAnswers ⊕ PackDefaults ⊕ OwnerOverrides, dependencies); add Country Pack L3 hook.
- **Done-when:** Resolver computes deterministic dependency-closed capability set; unknown country defaults to generic tax-OFF pack; typecheck passes.
