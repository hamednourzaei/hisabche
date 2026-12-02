# S7: Cores C5 + C4 end to end

- **Goal:** S7: Cores C5 + C4 end to end
- **Real files/packages to touch:** backend/src/services/crm/appointment.service.ts, backend/src/routes/appointment.routes.ts, backend/src/routes/service*, packages/ui/src/components/ui/customers/**
- **Concrete code tasks:** Wire C4 Booking & Resources with atomic slot capacity lock (409 SLOT_CONFLICT) and C5 Service & Work Orders (intake, estimate, approval, parts/labor, QC, handover, warranty).
- **Done-when:** Slot conflict returns 409 SLOT_CONFLICT; work order estimate->approval->parts/labor->invoice->handover runs end-to-end.
