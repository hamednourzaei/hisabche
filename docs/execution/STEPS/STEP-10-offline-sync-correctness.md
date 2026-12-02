# S10: Offline/sync correctness

- **Goal:** S10: Offline/sync correctness
- **Real files/packages to touch:** packages/local-engine/src/**, packages/sync/src/**, packages/ui/src/components/ui/sync*
- **Concrete code tasks:** Verify transactional local write + outbox, idempotency keys, per-aggregate quarantine, honest pending/ONLINE_ONLY/conflict states, and sync center UI.
- **Done-when:** Offline writes queue in outbox atomically; conflicts quarantine per aggregate and surface in sync center.
