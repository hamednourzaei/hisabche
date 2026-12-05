# Hisabche 100% Industry Readiness Report

- **Commit SHA:** `793feed2e61883da8e004ab4d5d7061fd1e1726b`
- **Overall Verdict:** `BLOCKED`

## Platform Blockers

| Blocker                                           | Status                 | Reason                                                                 |
| ------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------- |
| 1. Subscription → Workspace live proof            | `NEEDS_OWNER_DECISION` | Requires live Supabase / production confirmation                       |
| 2. Latest tenancy model deployed (`workspace_id`) | `NEEDS_OWNER_DECISION` | Migrations (`public-experience-01`, `02`) `PENDING HUMAN CONFIRMATION` |
| 3. Mobile sync adapter on primary offline path    | `BLOCKED`              | No Android emulator / device run verified                              |

## Reference Industries Summary (Phase 2)

| Industry           |  Score | Status    | Spec                                                   | Evidence                                                       |
| ------------------ | -----: | --------- | ------------------------------------------------------ | -------------------------------------------------------------- |
| `jewellery`        | 81/100 | `BLOCKED` | [jewellery-SPEC.md](./jewellery-SPEC.md)               | [jewellery-EVIDENCE.md](./jewellery-EVIDENCE.md)               |
| `pharmacy`         | 78/100 | `BLOCKED` | [pharmacy-SPEC.md](./pharmacy-SPEC.md)                 | [pharmacy-EVIDENCE.md](./pharmacy-EVIDENCE.md)                 |
| `restaurant`       | 83/100 | `BLOCKED` | [restaurant-SPEC.md](./restaurant-SPEC.md)             | [restaurant-EVIDENCE.md](./restaurant-EVIDENCE.md)             |
| `mechanic`         | 83/100 | `BLOCKED` | [mechanic-SPEC.md](./mechanic-SPEC.md)                 | [mechanic-EVIDENCE.md](./mechanic-EVIDENCE.md)                 |
| `currencyExchange` | 81/100 | `BLOCKED` | [currencyExchange-SPEC.md](./currencyExchange-SPEC.md) | [currencyExchange-EVIDENCE.md](./currencyExchange-EVIDENCE.md) |

## 67 × 15 Acceptance Matrix

|   # | Industry             | Profile | Showcase | Isolation | Onboard | CoreOps | Engines | Inv  | Acct | Reports | RBAC | Offline | PG17    | Browser | Status  |
| --: | -------------------- | ------- | -------- | --------- | ------- | ------- | ------- | ---- | ---- | ------- | ---- | ------- | ------- | ------- | ------- |
|   1 | `retail`             | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|   2 | `wholesale`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|   3 | `grocery`            | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|   4 | `bakery`             | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|   5 | `butcher`            | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|   6 | `restaurant`         | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|   7 | `cafe`               | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|   8 | `fruitVegetable`     | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|   9 | `dairy`              | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  10 | `nuts`               | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  11 | `spices`             | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  12 | `jewellery`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  13 | `watches`            | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  14 | `currencyExchange`   | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  15 | `clothing`           | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  16 | `fabric`             | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  17 | `fabricRoll`         | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  18 | `shoes`              | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  19 | `carpet`             | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  20 | `tailoring`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  21 | `mobilePhones`       | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  22 | `computers`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  23 | `computerComponents` | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  24 | `electronics`        | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  25 | `itServices`         | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  26 | `hardware`           | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  27 | `buildingMaterials`  | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  28 | `paint`              | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  29 | `timber`             | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  30 | `glass`              | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  31 | `construction`       | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  32 | `manufacturing`      | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  33 | `autoParts`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  34 | `carDealer`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  35 | `mechanic`           | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  36 | `fuel`               | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  37 | `furniture`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  38 | `kitchenware`        | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  39 | `homeAppliances`     | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  40 | `stationery`         | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  41 | `toys`               | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  42 | `giftShop`           | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  43 | `pharmacy`           | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  44 | `cosmetics`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  45 | `clinic`             | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  46 | `barber`             | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  47 | `beautySalon`        | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  48 | `optician`           | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  49 | `agriculture`        | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  50 | `livestock`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  51 | `seedsFertilizer`    | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  52 | `flowers`            | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  53 | `transport`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  54 | `freightTransport`   | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  55 | `passengerTransport` | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  56 | `courier`            | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  57 | `travelAgency`       | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  58 | `realEstate`         | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  59 | `printing`           | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  60 | `photography`        | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  61 | `education`          | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  62 | `laundry`            | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  63 | `repairs`            | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  64 | `wedding`            | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  65 | `security`           | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  66 | `consulting`         | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  67 | `translation`        | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
|  68 | `other`              | PASS    | PASS     | PASS      | PASS    | PASS    | PASS    | PASS | PASS | PASS    | PASS | PARTIAL | BLOCKED | BLOCKED | BLOCKED |
