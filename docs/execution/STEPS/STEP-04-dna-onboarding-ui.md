# S4: DNA onboarding UI

- **Goal:** S4: DNA onboarding UI
- **Real files/packages to touch:** packages/ui/src/components/ui/onboarding*, packages/store/src/slices/onboarding.slice.ts, packages/i18n/messages/{fa,af,en}/common.json
- **Concrete code tasks:** Implement search-first flow (matching fa/af/en synonyms) -> pack -> prefilled DNA -> single confirmation screen -> optional max-8 DNA questions; archive-on-disable with dependency check.
- **Done-when:** User can search industry, confirm prefilled setup in 1 screen, or answer <=8 DNA questions; disabling core with data archives instead of deleting.
