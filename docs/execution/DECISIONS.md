# Execution Decisions Log (Append-Only)

- `2026-12-02` | `SPEC-PATH`: Spec located at `docs/target/TARGET-STATE-67-SPEC.md` (2,519 lines, §0–§15 + Appendix A/B/C + 67 industries in §4.2); §16 Amendments appended verbatim.
- `2026-12-02` | `DEFAULT-OFFLINE`: Offline invoice credit limit undecided -> no invented cap; offline payment auto-allocation -> none (unmatched stays unallocated); offline returns -> closed unless financial parity proven.
- `2026-12-02` | `DEFAULT-SENSITIVE`: Sensitive operations (clinical, pharmacy restricted, currency exchange execution, payroll, document vault, body measurements, prescriptions) -> deny by default, explicit permission, encrypted local storage or `ONLINE_ONLY`.
- `2026-12-02` | `DEFAULT-PUBLIC`: Public/customer engagement features (C10 links, approval room, inquiry) -> OFF and private by default.
- `2026-12-02` | `DEFAULT-BOOKING`: Public booking gateway and final atomic slot confirmation -> `ONLINE_ONLY`; offline creates only a local draft or queued request.
- `2026-12-02` | `DEFAULT-COUNTRY`: Unknown country -> generic Country Pack with tax OFF and an explicit notice; country rules only restrict or extend defaults, never bypass permissions.
- `2026-12-02` | `DEFAULT-VOICE`: Voice transcription or unconfigured external AI/providers -> `ONLINE_ONLY`.
