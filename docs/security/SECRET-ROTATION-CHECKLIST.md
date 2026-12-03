# Secret Rotation Checklist (Security P0 — §10)

- **Status:** `BLOCKED` (`NEEDS_OWNER_DECISION` / Owner Execution Required)
- **Date:** `2026-12-03`
- **Reason:** `.env.production` and `.env.staging` existed in historical git commits (`02dbc66`, `c95f6e2`, `f9a3e68`). HEAD only tracks `.env.example`, and `.gitignore` blocks all `.env*` files, but historical secrets must be rotated by the owner.

## 1. Mandatory Owner Rotation Checklist

- [ ] **PostgreSQL / Supabase Database Password** (Dashboard -> Settings -> Database)
- [ ] **Supabase `service_role` Key** (regenerate API key & update Render/backend env)
- [ ] **Supabase `anon` Key** (regenerate API key & update Vercel/web/admin/mobile/desktop env)
- [ ] **JWT / Signing Keys** (`JWT_SECRET`, offline license signing keypair if exposed)
- [ ] **SMTP / Email & SMS OTP Tokens** (provider API keys / credentials)
- [ ] **Deployment & Infrastructure Secrets** (Vercel, Render, Cloudflare, Redis/Upstash, S3/R2 tokens)

## 2. Git History Rewrite Decision (`NEEDS_OWNER_DECISION`)

- [ ] Decide whether to rewrite public repository history (`git filter-repo --path .env.production --path .env.staging --invert-paths` followed by `git push --force`) after all secret rotations above are complete.
- **Note:** Coding agents never execute `git filter-repo` or `git push --force` (`AGENTS.md` §0).
