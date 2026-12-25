# ED Carrier Trader – Stage 1 Research

Status: research only, no code. Last updated 2026-12-25.

> **Verification caveat:** the research sandbox could not resolve `api.ardent-insight.com`, so no live calls were made. Everything about Ardent below comes from its official README (github.com/iaincollins/ardent-api). Exact JSON field names and real latency must be confirmed in a short "spike" at the start of Stage 2 (see §6).

---

## 1. Data source

### 1.1 What the app needs
For each candidate trade: buy station + price + supply, sell station + price + demand, distances, pad size, and **data age**. Data must be fresh and anonymous (no per-user keys baked into an APK).

### 1.2 Ardent API (iaincollins/ardent-api) – findings
* Public REST, **no auth, no API key, no rate limits** ("respectful use appreciated"). Open source (AGPL), can be self-hosted. Data comes from EDDN (the live player-submitted feed), so it is as fresh as player scans.
* ~16k trade systems, ~43k stations, ~5k fleet carriers, ~560k market updates/day.
* **Commodity-centric, not route-centric.** There is **no "best trade routes" endpoint** and no "all markets within X ly" endpoint. Useful endpoints:
  * `GET /v2/commodities` – all commodity names with min/max/avg prices (excludes carriers, updated daily).
  * `GET /v2/system/name/{system}` – system info (coordinates to confirm).
  * `GET /v2/system/name/{system}/commodity/name/{commodity}/nearby/exports` – places to **buy** (cheapest first, up to 1000 results).
  * `GET /v2/system/name/{system}/commodity/name/{commodity}/nearby/imports` – places to **sell** (highest price first, up to 1000).
  * Params: `maxDistance` (ly, **default 100, max 500**), `minVolume`, `maxPrice`/`minPrice`, `fleetCarriers` (true/false/null), `maxDaysAgo` (default 30).
* **Fit with requirements**
  * Default radius 500 ly == the API's maximum `maxDistance`. A radius above 500 is not possible with this API.
  * `fleetCarriers=false` excludes other players' carrier markets (unreliable/short-lived) – recommended default.
  * `maxDaysAgo` gives a native freshness control (recommend default 2–3 days, user-configurable).
* **Limitations**
  * Radius is measured from a *single reference system* per query. Pairing buys with sells, and the buy↔sell station distance, must be computed client-side (needs system coordinates in results – verify).
  * A full opportunity list needs ~N commodities × 2 calls (N ≈ 100–130 non-rare commodities → ~250 requests per refresh). Fine with no rate limit if parallelised (4–6 at a time) and cached. Optimisation: skip commodities whose avg sell − avg buy from `/v2/commodities` is unpromising.
  * Single volunteer-run service: no SLA; README warns filters/logic may evolve (changes "additive"). Mitigate with an adapter layer + cached last result.
  * CORS headers unknown → on Android use native HTTP (§2) so CORS is irrelevant.

### 1.3 Alternatives considered

| Source | Verdict |
|---|---|
| **Ardent API** | **Recommended primary.** Free, anonymous, fresh, supports radius + carrier + age filtering. |
| **Spansh API** (docs.spansh.co.uk) | **Recommended fallback.** Station search (market filters) and `POST /trade/route` (async job). Good data, but built for ships and job/poll based; less convenient for "list everything within 500 ly". Nightly dumps are GBs – not phone-suitable. |
| **EDDN** (live ZeroMQ feed) | Rejected: firehose; needs an always-on backend. Ardent already ingests it. |
| **EDSM** | Rejected: no bulk market data. |
| **Inara API** | Rejected: needs per-app registration + user keys, strict limits, no public trade query. (Inara is the *UI inspiration* only.) |
| **Frontier CAPI** | Out of scope for v1: OAuth with a registered Frontier app. Could later auto-read carrier name/callsign/capacity/location. |

**Decision:** Ardent primary behind a `MarketDataProvider` interface; Spansh optional later.

---

## 2. Development approach

Constraints: Android APK, entirely vibe-coded, simple, testable in the dev environment.

| Option | Pros | Cons |
|---|---|---|
| **Capacitor + TypeScript + React (Vite)** ✅ | One web codebase; develop/test in a desktop browser (and Playwright), no emulator; LLMs are strongest at TS/React; Capacitor wraps into an APK; native HTTP plugin avoids CORS; APK built in GitHub Actions. | Needs JDK + Android SDK for the APK build only. |
| Kotlin + Jetpack Compose | Native fidelity | Heavier toolchain; needs emulator/device |
| Flutter (Dart) | Good UI | Less LLM-reliable; needs emulator |
| Expo / React Native | TS, near-native | More moving parts (EAS or local toolchain) |
| Pure PWA | Simplest | You asked for an APK (same code can also ship as PWA) |

**Recommendation: Capacitor + React + TypeScript + Vite.** Minimal dependencies:
* UI: React + plain CSS (or Tailwind).
* Persistence: **Dexie (IndexedDB)** for settings, trades, history, market cache.
* HTTP: Capacitor `CapacitorHttp` (native) with `fetch` in browser dev.
* Tests: Vitest for profit/opportunity logic; Playwright smoke test.
* Build: GitHub Actions → APK artifact; sideload (signing keystore in repo secrets).

---

## 3. Profit maths (proposed – confirm, see Q1)

Flow: a **loader** hauls from source station A into your carrier; carrier jumps; an **unloader** hauls from carrier to destination station B.

`A_buy` = price source station sells at; `B_sell` = price destination pays; `C_buy` = carrier buy order (carrier pays loader); `C_sell` = carrier sell order (carrier charges unloader); `n` = tonnes.

* Loader profit = `(C_buy − A_buy) × n`
* Unloader profit = `(B_sell − C_sell) × n`
* Carrier profit = `(C_sell − C_buy) × n`
* Total = `(B_sell − A_buy) × n` (sum of the three – a good unit-test invariant)

Defaults: `C_buy = A_buy + minLoaderProfit`, `C_sell = B_sell − minUnloaderProfit`, `n` = carrier capacity (capped by supply/demand). Trades where carrier profit would be negative are flagged "not viable for your settings". The user can override `C_buy`, `C_sell`, `n` on an active trade.

---

## 4. Recommended structure

```
/src
  domain/        # pure TS, unit-tested
    types.ts           Commodity, Market, Opportunity, ActiveTrade, Settings
    profit.ts          loader/unloader/carrier maths, default price derivation
    opportunities.ts   pair buys & sells, apply filters, rank
  data/
    MarketDataProvider.ts   interface
    ardentProvider.ts       Ardent client (parallel fetch, retry, cache)
    cache.ts                last refresh + raw results
  storage/
    db.ts              Dexie: settings, activeTrades, tradeHistory, marketCache
  ui/
    screens/  Opportunities (main, Inara-style), ActiveTrades, History, Settings
    components/  TradeRow, PriceInput, ProfitSummary, AgeBadge
  app/             routing (bottom tabs), providers
/android           generated by Capacitor
/.github/workflows android-apk.yml, ci.yml
/docs              research.md, decisions.md
```

* `Settings`: carrierName, callsign (`XXX-XXX`), capacity, **carrierSystem** (needed – Q2), radiusLy (500, ≤500), minLoaderProfit (10k), minUnloaderProfit (10k), maxDataAgeDays, pad-size filter, include-carrier-markets (default off).
* `ActiveTrade`: snapshot of the opportunity at selection (stations, prices, timestamps) + user `carrierBuy`, `carrierSell`, `units`, status, completedAt. History = same table with status `complete`, so profit stays stable.

Dependencies: React, Vite, TypeScript, Capacitor (core/android), Dexie, Vitest, Playwright. No server.

---

## 5. Risks

1. Ardent is one volunteer-hosted service → adapter + cache + visible data age.
2. ~250 calls per refresh → throttle, cache per commodity, incremental refresh.
3. Pairing logic is ours → unit-test `profit.ts`/`opportunities.ts`.
4. Player-submitted data goes stale; carrier jumps/trades change supply/demand → age colouring and disclaimers.
5. Android build specifics: signing, SDK versions.

---

## 6. Proposed Stage 2

1. **Spike:** real Ardent calls to confirm field names (coordinates, pad size, station type, distance-to-arrival, updatedAt, carrier flag), payload size, latency, CORS.
2. Scaffold Capacitor + React + Vite + CI; prove APK pipeline with a hello-world build.
3. Domain + tests → provider → UI screens → polish.

---

## 7. Questions / decisions for you

1. **Minimum hauler profit – per tonne or per whole load?** I assumed **per tonne**; this drives all price recommendations. (Alternatives: per load, or % of margin.)
2. **Radius reference:** from the carrier's current system (entered manually; no journal access on Android, CAPI out of scope)? Does 500 ly also constrain buy-station ↔ sell-station distance (one carrier jump)? I assume buy within 500 ly of the carrier, sell within 500 ly of the buy system.
3. **500 ly cap:** OK to cap the radius setting at Ardent's maximum?
4. **Other players' carrier markets:** exclude (recommended) or optional?
5. **Landing pad / station type / distance-from-star filters:** needed for your hauler ships?
6. **Data freshness default:** 3 days OK (Ardent default is 30)?
7. **Default units:** carrier capacity, or min(capacity, supply, demand) (recommended)? Is "capacity" free cargo space?
8. **Platform:** Android only, or also PWA? Sideload APK or Play Store signing?
9. **Storage:** local-only (recommended) vs cloud sync (needs backend). Want JSON/CSV export of history?
10. **Framework:** happy with Capacitor + React + TypeScript?
11. **Rare goods / illegal commodities:** exclude by default?
12. **Multiple carriers?** Assume one carrier with many active trades?
13. **Attribution:** credit Ardent/EDDN/Frontier in an About screen. OK?
