# S9: Roles, permission presets & sensitive-data classes

- **Goal:** S9: Roles, permission presets & sensitive-data classes
- **Real files/packages to touch:** backend/src/services/authorization/**, backend/src/middleware/authorize.middleware.ts, packages/validation/src/schemas/*
- **Concrete code tasks:** Define role presets (owner, manager, accountant, cashier, warehouse, field staff, custom) as data on existing RBAC; enforce sensitive-data classes (clinical, prescription, body measurements).
- **Done-when:** Sensitive data denied by default and gated by explicit permission; role presets resolve cleanly.
