# S6: Cores C1 + C2 + C3 end to end

- **Goal:** S6: Cores C1 + C2 + C3 end to end
- **Real files/packages to touch:** backend/src/services/inventory-costing/**, backend/src/routes/till\*, backend/src/services/invoices/**, packages/ui/src/components/ui/{warehouse,till,sales}/**
- **Concrete code tasks:** Ensure catalog/stock/purchasing (C1), POS/cash shifts/drawers/receipts (C2), and quotes/orders/deposits/returns/credit notes (C3) work end-to-end with integer money and ledger posting.
- **Done-when:** Retail sale -> stock effect -> ledger entry -> receipt -> shift close -> report works; typecheck & guard pass.
