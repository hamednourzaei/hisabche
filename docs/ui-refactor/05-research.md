# Phase 3 — Benchmark Research & Persian/Bidi Ergonomics

- **Date:** 2026-12-02

## 1. Product Teardowns (8 Products)

1. **Holoo (هلو — https://www.holoo.co.ir, 2026-12-02):** High keyboard speed for Persian shopkeepers, dense voucher grids; _Principle extracted:_ numeric/voucher entry must stay single-screen without modal hopping.
2. **Sepidar System (سپیدار — https://sepidarsystem.com, 2026-12-02):** Clear fiscal period & module separation (Sales, Inventory, Treasury, Accounting); _Principle extracted:_ strict domain hubs with clear role/period status banners.
3. **Zoho Books (https://www.zoho.com/books, 2026-12-02):** Left/start-aligned master-detail lists + single primary CTA (`+ New`) per list; _Principle extracted:_ exactly 1 primary action per view + overflow menu for secondary bulk actions.
4. **Xero (https://www.xero.com, 2026-12-02):** Clean reconciliation cards, calm neutral surfaces, strong status pills; _Principle extracted:_ semantic status tokens (`success`, `warning`, `destructive`, `info`) with >=4.5:1 contrast.
5. **Linear (https://linear.app, 2026-12-02):** Crisp keyboard-first density, subtle 1px borders, zero dead-space headers, dark-first precision; _Principle extracted:_ compact header + filter bar (`<=1` tab row, filters in-line).
6. **SAP Fiori (https://experience.sap.com/fiori-design-web, 2026-12-02):** Enterprise floorplans (Overview, List Report, Object Page, Wizard); _Principle extracted:_ 8 canonical page templates across all 48+ routes.
7. **QuickBooks Online (https://quickbooks.intuit.com, 2026-12-02):** Express in-place drawers/modals for quick payments & receipts; _Principle extracted:_ express actions without leaving the hub.
8. **Wave Accounting (https://www.waveapps.com, 2026-12-02):** Approachable onboarding & empty states with direct next action; _Principle extracted:_ explicit empty/error/offline states that never look like "0 balance".

## 2. Persian Typography & Bidi Rules

- **Font:** `Vazirmatn` (bundled locally in `app-shell` and web) with `tabular-nums` for all monetary columns.
- **Logical CSS:** Strictly `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`, `border-s`, `border-e`.
- **Bidi Isolation:** Phone numbers, SKUs, IBANs, barcodes, and Latin codes use `dir="ltr"` + `unicode-bidi: isolate` inside RTL prose.
- **Zero-overlap 1366x768 & 360px:** No horizontal scroll at 360px; tables degrade to cards below 768px.
