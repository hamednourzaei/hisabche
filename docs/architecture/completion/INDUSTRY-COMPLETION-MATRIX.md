# 67-Industry Completion Matrix

> **Last Verified Commit:** `23e78bed` | **Date:** `2026-12-02`
> Canonical Source: `INDUSTRY_KEYS` (67) in `packages/validation/src/schemas/industry-profiles.ts`, `INDUSTRY_PACKS` in `packages/validation/src/schemas/industry-packs.ts`, reconciled 1:1 with `BUSINESS_TYPES` (64) + `BUSINESS_MODELS` (2) + `other` in `packages/ui-contract/src/business-types.ts`.

## Honest Status Summary

- **Pack & Isolation Contract (`IMPLEMENTED_AND_VERIFIED`):** All **67 / 67** packs pass `pnpm lifecycle:check` (gates `a`–`f`) and `v11-architecture-acceptance.test.ts` (`670` ERP cells, `670` engagement cells, negative exclusions, `fa/af/en` synonyms, valid primary route & permission key).
- **End-to-End Runtime Workflows (`PARTIALLY_IMPLEMENTED` + `UNVERIFIED`):** Because `business-capabilities.ts` classifies `37/54` capabilities as `partial` and `15/22` engines as `offlineStatus: partial`, full per-industry online+offline+device E2E journeys are **not** yet proven for all 67 industries. Each row below marks Pack/Guard as `SUPPORTED_AND_VERIFIED` and Full E2E Workflow as `PARTIAL` (`UNVERIFIED` on physical devices/live browser).

|   # | Industry Key         | Primary Action Route | Defaults | Exclusions | ERP Applicable (/10) | Engagement Applicable (/10) | Pack & Guard             | Full E2E Workflow        |
| --: | -------------------- | -------------------- | -------: | ---------: | -------------------: | --------------------------: | ------------------------ | ------------------------ |
|   1 | `retail`             | `/invoices/new`      |        0 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|   2 | `wholesale`          | `/invoices/new`      |        0 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|   3 | `grocery`            | `/invoices/new`      |        2 |          4 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|   4 | `bakery`             | `/till`              |        3 |          3 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|   5 | `butcher`            | `/till`              |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|   6 | `restaurant`         | `/till`              |        3 |          3 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|   7 | `cafe`               | `/till`              |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|   8 | `fruitVegetable`     | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|   9 | `dairy`              | `/till`              |        2 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  10 | `nuts`               | `/invoices/new`      |        2 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  11 | `spices`             | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  12 | `jewellery`          | `/invoices/new`      |        6 |          3 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  13 | `watches`            | `/invoices/new`      |        4 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  14 | `currencyExchange`   | `/invoices/new`      |        1 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  15 | `clothing`           | `/invoices/new`      |        1 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  16 | `fabric`             | `/invoices/new`      |        4 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  17 | `fabricRoll`         | `/invoices/new`      |        4 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  18 | `shoes`              | `/invoices/new`      |        1 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  19 | `carpet`             | `/invoices/new`      |        5 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  20 | `tailoring`          | `/invoices/new`      |        2 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  21 | `mobilePhones`       | `/invoices/new`      |        4 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  22 | `computers`          | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  23 | `computerComponents` | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  24 | `electronics`        | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  25 | `itServices`         | `/operations`        |        2 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  26 | `hardware`           | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  27 | `buildingMaterials`  | `/invoices/new`      |        4 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  28 | `paint`              | `/invoices/new`      |        4 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  29 | `timber`             | `/invoices/new`      |        4 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  30 | `glass`              | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  31 | `construction`       | `/manufacturing`     |        5 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  32 | `manufacturing`      | `/manufacturing`     |        5 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  33 | `autoParts`          | `/invoices/new`      |        2 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  34 | `carDealer`          | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  35 | `mechanic`           | `/operations`        |        2 |          4 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  36 | `fuel`               | `/invoices/new`      |        4 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  37 | `furniture`          | `/invoices/new`      |        2 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  38 | `kitchenware`        | `/invoices/new`      |        0 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  39 | `homeAppliances`     | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  40 | `stationery`         | `/invoices/new`      |        1 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  41 | `toys`               | `/invoices/new`      |        2 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  42 | `giftShop`           | `/invoices/new`      |        1 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  43 | `pharmacy`           | `/customers`         |        5 |          3 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  44 | `cosmetics`          | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  45 | `clinic`             | `/customers`         |        3 |          3 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  46 | `barber`             | `/customers`         |        1 |          3 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  47 | `beautySalon`        | `/customers`         |        1 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  48 | `optician`           | `/customers`         |        5 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  49 | `agriculture`        | `/manufacturing`     |        4 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  50 | `livestock`          | `/manufacturing`     |        4 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  51 | `seedsFertilizer`    | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  52 | `flowers`            | `/invoices/new`      |        2 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  53 | `transport`          | `/invoices/new`      |        3 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  54 | `freightTransport`   | `/invoices/new`      |        4 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  55 | `passengerTransport` | `/invoices/new`      |        2 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  56 | `courier`            | `/invoices/new`      |        2 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  57 | `travelAgency`       | `/invoices/new`      |        5 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  58 | `realEstate`         | `/manufacturing`     |        4 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  59 | `printing`           | `/manufacturing`     |        4 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  60 | `photography`        | `/customers`         |        3 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  61 | `education`          | `/customers`         |        2 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  62 | `laundry`            | `/customers`         |        3 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  63 | `repairs`            | `/operations`        |        2 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  64 | `wedding`            | `/customers`         |        3 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  65 | `security`           | `/manufacturing`     |        2 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  66 | `consulting`         | `/manufacturing`     |        3 |          0 |                   10 |                           8 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
|  67 | `other`              | `/invoices/new`      |        0 |          0 |                   10 |                           6 | `SUPPORTED_AND_VERIFIED` | `PARTIAL` (`UNVERIFIED`) |
