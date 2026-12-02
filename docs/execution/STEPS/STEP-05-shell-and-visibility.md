# S5: 8-section shell & visibility rule

- **Goal:** S5: 8-section shell & visibility rule
- **Real files/packages to touch:** packages/ui-contract/src/navigation.ts, packages/ui/src/components/ui/layout*, packages/app-shell/src/app/app.tsx, backend/src/middleware/profile-capability.middleware.ts
- **Concrete code tasks:** Map navigation to <=8 primary sections derived from resolver; enforce Visible = CapabilityResolved AND RoleAllows AND EntitlementAllows AND OwnerConfigAllows AND RecordStateAllows AND PlatformSupports AND CountryPackAllows; remove dead buttons.
- **Done-when:** Navigation has <=8 sections; role homes resolve from data; backend & local-engine reject unresolved capabilities.
