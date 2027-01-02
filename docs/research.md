# ED Carrier Trader – Stage 1 Research

Status: research only, no code. Last updated 2026-12-25 (rev 2: added Spansh station search, filter requirements, web-app option).

> **Verification caveat:** the research sandbox can only reach GitHub; `api.ardent-insight.com` and `spansh.co.uk` could not be called. Ardent findings come from its README (github.com/iaincollins/ardent-api). Spansh findings come from its published OpenAPI/model schemas (github.com/spansh/elite_dangerous_schemas), which define the station record but **not** the exact request body of `POST /api/stations/search`. Request shapes, field names, CORS and latency must be confirmed in the Stage 2 spike (§6).

---

## 1. Data source

### 1.1 What the app needs
For each candidate trade: buy station + price + supply, sell station + price + demand, distances, pad size, and **data age**. Data must be fresh and anonymous (no per-user keys).

**Result filters (from product owner):**

| Filter | Default | Notes |
|---|---|---|
| Supply (buy side) / demand (sell side) minimum | 25,000 | user setting |
| Landing pad | Large (L) | user choice L or M; "L" = has large pad, "M" = has medium pad or larger |
| Surface stations | excluded | out of scope (planetary ports/outposts/settlements) |
| Fleet carriers | excluded | |
| Region | "the bubble" only | Colonia out of scope |
| Radius | 500 ly, configurable, no cap | max distance **buy system → sell system** (carrier location is irrelevant; 500 ly is just one carrier jump, multi-jump is fine) |
| Data age | 3 days | |

**API-call budget goal:** minimal, polite use. Ideal flow is "find the best X stations per commodity by price, then pair them", not per-station lookups.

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
  * The 500 ly `maxDistance` cap and single reference system matter less now: radius applies buy→sell, so it is computed client-side from coordinates. Ardent's `nearby` endpoints could not search the whole 2,000 ly bubble in one call, which makes **Spansh the better primary source**.
  * `fleetCarriers=false` excludes other players' carrier markets (unreliable/short-lived) – recommended default.
  * `maxDaysAgo` gives a native freshness control (recommend default 2–3 days, user-configurable).
* **Limitations**
  * Radius is measured from a *single reference system* per query. Pairing buys with sells, and the buy↔sell station distance, must be computed client-side (needs system coordinates in results – verify).
  * A full opportunity list needs ~N commodities × 2 calls (N ≈ 100–130 non-rare commodities → ~250 requests per refresh). Fine with no rate limit if parallelised (4–6 at a time) and cached. Optimisation: skip commodities whose avg sell − avg buy from `/v2/commodities` is unpromising.
  * Single volunteer-run service: no SLA; README warns filters/logic may evolve (changes "additive"). Mitigate with an adapter layer + cached last result.
  * CORS headers unknown (the Ardent website itself calls this API cross-origin, so probably enabled – verify).
  * **No pad-size or surface/planetary filter** on the commodity endpoints (pad size is only a filter on `nearest/{service}`), so those filters would be applied client-side if the result rows carry them, or need extra station lookups.
* **Call-reduction plan if Ardent is used:** call `/v2/commodities` once a day, keep the ~15–25 commodities with the widest avg-sell minus avg-buy spread, then make 2 calls each (`nearby/exports` + `nearby/imports`, with `minVolume=25000`, `fleetCarriers=false`, `maxDaysAgo=3`) → ~30–50 calls per refresh instead of ~250.

### 1.3 Spansh API – station search (spansh.co.uk/api)
What the schemas confirm (from `model.openapi.json`, `SearchStation`):
* Station record includes **`market`** (array of `{commodity, category, supply, demand, buy_price, sell_price, is_rare}`), `market_updated_at`, **`has_large_pad`, `large_pads`, `medium_pads`, `small_pads`**, **`is_planetary`**, `type` (Coriolis/Orbis/Ocellus/Outpost/Asteroid base/**Drake-Class Carrier**/Settlement/…), `system_x/y/z` (ly coordinates), `system_population`, `system_region`, `distance_to_arrival`, `visits_24h`/`visits_7d` (popularity from EDDN), `carrier_name`.
* Other endpoints: `GET /{kind}/searchable_fields` and `/{kind}/sortable_fields` (self-describing filter/sort list for `systems`, `stations`, `bodies`), `GET /station/{marketId}`, `GET /nearest`, `POST /trade/route|loops|enroute` (async job + `GET /results/{job}`).
* The station search itself (`POST https://spansh.co.uk/api/stations/search`, used by the Spansh website) takes a JSON body with filters, sort, page size and a reference system (shape from memory of the website, **to be confirmed**): e.g. filter `market` by commodity name with `supply`/`demand` min, `has_large_pad`, `is_planetary=false`, `type` excluded, `distance` from a reference system; sort by a commodity's `buy_price` ascending / `sell_price` descending; `size` up to ~hundreds per page.
* **Fit with requirements – this is a strong match:** supply/demand minimum, pad, surface exclusion, carrier exclusion (via `type`), radius, and best-price ordering can all be **server-side filters in one query per commodity side**, returning only the top X stations (with coordinates and market-updated time). That is exactly the "search then pick best X" flow wanted.
* **Bubble filter (decided):** within 2,000 ly of Sol (Colonia is ~22,000 ly away). Applied as a distance-from-Sol / coordinate filter in the Spansh query (or client-side).
* **Limitations / unknowns:** no documented rate limits (be polite: cache, a few queries); maintained by one volunteer; stations only appear with the commodity filter style the site supports; prices are per-station snapshots from EDDN, same freshness class as Ardent (check `market_updated_at`); CORS unknown; dumps (GB-sized) not suitable for a phone.

### 1.4 Alternatives considered

| Source | Verdict |
|---|---|
| **Spansh station search** | **Recommended primary candidate** (pending spike): server-side filters match all required filters; fewest calls. |
| **Ardent API** | **Recommended co-source:** `/v2/commodities` to choose which commodities are worth querying, cross-check/fallback prices, and `maxDaysAgo`/`fleetCarriers` filters. Anonymous, no rate limits. |
| **Spansh `/trade/route` etc.** | Not used: ship-oriented async planner; we need carrier-specific buy/sell logic. |
| **EDDN** (live ZeroMQ feed) | Rejected: firehose; needs an always-on backend. Ardent already ingests it. |
| **EDSM** | Rejected: no bulk market data. |
| **Inara API** | Rejected: needs per-app registration + user keys, strict limits, no public trade query. (Inara is the *UI inspiration* only.) |
| **Frontier CAPI** | Out of scope for v1: OAuth with a registered Frontier app. Could later auto-read carrier name/callsign/capacity/location. |

**Decision (pending spike):** multiple public sources behind a `MarketDataProvider` interface. Proposed pipeline per refresh:
1. (Optional, daily) Ardent `/v2/commodities` → shortlist of ~15–25 commodities with the widest price spread.
2. Per shortlisted commodity, 2 Spansh station searches (best X sources by lowest `buy_price` with supply ≥ min; best X buyers by highest `sell_price` with demand ≥ min), all with the pad / non-planetary / non-carrier / within-2,000-ly-of-Sol / not-rare / not-prohibited filters applied (server-side where possible). The buy→sell radius is applied when pairing.
3. Client pairs sources to buyers (distance via coordinates ≤ jump range), computes margin and carrier-based profits.
4. Fall back to Ardent `nearby/exports|imports` (+ client-side filters) if Spansh is unavailable.
→ roughly **30–50 requests per refresh**, cached, user-triggered.

---

## 2. Development approach

Constraints: runs on the user's Android device, no server infrastructure, entirely vibe-coded, simple, testable in the dev environment. A web app is acceptable.

| Option | Pros | Cons |
|---|---|---|
| **Installable web app (PWA): React + TypeScript + Vite, hosted free on GitHub Pages** ✅ | Simplest: no Android SDK/signing/APK; install from Chrome ("Add to Home screen") and it runs full-screen offline; updates deploy by pushing to GitHub; same dev/test loop in a browser; data stored locally (IndexedDB). "Hosting" is static files only – not server infrastructure you run. | Browser `fetch` needs the data APIs to send **CORS headers** (unverified for Spansh/Ardent – top spike item). No real APK. |
| Same code wrapped with **Capacitor** → APK | Native HTTP bypasses CORS; real APK | Needs JDK/Android SDK + signing; more build complexity |
| Kotlin / Flutter / React Native | Native feel | Heavier; harder to verify without an emulator |

**Recommendation: PWA (React + TypeScript + Vite) first; Capacitor wrapper only if the spike shows a source lacks CORS** (the code is identical, so this is a low-regret path). A third-party CORS proxy is a last resort and not recommended (reliability/privacy).

Minimal dependencies:
* UI: React + plain CSS (or Tailwind); `vite-plugin-pwa` for install/offline.
* Persistence: **Dexie (IndexedDB)** for settings, trades, history, market cache. Mark storage persistent (`navigator.storage.persist()`) and offer JSON export/import, since browser storage can be cleared.
* HTTP: `fetch` with limited concurrency (3–4) and caching.
* Tests: Vitest for profit/opportunity logic; Playwright smoke test.
* Deploy: GitHub Actions → GitHub Pages.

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
    spanshProvider.ts       Spansh station search (primary, pending spike)
    ardentProvider.ts       Ardent client (commodity shortlist, fallback)
    cache.ts                last refresh + raw results
  storage/
    db.ts              Dexie: settings, activeTrades, tradeHistory, marketCache
  ui/
    screens/  Opportunities (main, Inara-style), ActiveTrades, History, Settings
    components/  TradeRow, PriceInput, ProfitSummary, AgeBadge
  app/             routing (bottom tabs), providers
/public             PWA manifest + icons
/.github/workflows pages-deploy.yml, ci.yml
/docs              research.md, decisions.md
```

* `Settings`: carrierName, callsign (`XXX-XXX`), capacity, radiusLy (500, buy→sell, uncapped), minLoaderProfit (10k), minUnloaderProfit (10k), minSupplyDemand (25k), padSize (L default | M), maxDataAgeDays (3), topXPerCommodity. No carrier-location setting. Fixed: exclude planetary, carriers, rares and station-prohibited commodities; bubble = 2,000 ly of Sol.
* `ActiveTrade`: snapshot of the opportunity at selection (stations, prices, timestamps) + user `carrierBuy`, `carrierSell`, `units`, status, completedAt. History = same table with status `complete`, so profit stays stable.

Dependencies: React, Vite, vite-plugin-pwa, TypeScript, Dexie, Vitest, Playwright (Capacitor only if CORS forces it). No server.

---

## 5. Risks

1. Both sources are volunteer-hosted → provider interface, two sources, cache, visible data age.
2. **CORS**: a browser-only app fails if a source doesn't allow cross-origin requests → spike first; Capacitor wrapper is the fallback.
3. Spansh search request shape is unverified (docs list it only via the website) → spike; `searchable_fields` endpoint helps discover filters.
4. Call volume → ~30–50 requests per refresh, throttled, cached, user-triggered.
5. Pairing logic is ours → unit-test `profit.ts`/`opportunities.ts`.
6. Player-submitted data goes stale; carrier jumps change supply/demand → age colouring and disclaimers.
7. Browser storage can be cleared → persistent storage + JSON export/import.

---

## 6. Proposed Stage 2

1. **Spike (run from a normal network, ideally from a browser page to test CORS):**
   * Spansh: `GET /api/stations/searchable_fields`; a `POST /api/stations/search` with commodity + supply + pad + non-planetary + carrier-excluded + distance-from-Sol filters and price sort; confirm the bubble approach, result size/latency.
   * Ardent: `/v2/commodities`, one `nearby/exports` response (fields, pad/planetary info).
   * Both: CORS headers, rate-limit headers.
2. Scaffold React + Vite + PWA + GitHub Pages deploy; install it on the Android device.
3. Domain + tests → providers → UI screens → polish.

---

## 7. Decisions (answered by product owner)

| # | Decision |
|---|---|
| 1 | Minimum hauler profit is **per tonne** (default 10k each for loader and unloader). |
| 2 | Carrier location is **irrelevant** (no carrier-system setting). Radius (default 500 ly) is the max **buy→sell system distance**, **configurable with no cap**; multi-jump trades are fine. |
| 3 | "The bubble" = **within 2,000 ly of Sol**. |
| 4 | No distance-from-arrival (Ls) filter. |
| 5 | Max data age is a **setting, default 3 days**. |
| 6 | Default units = **min(capacity, supply, demand)**. |
| 7 | **PWA on GitHub Pages** (free static hosting, public repo); Capacitor APK only if CORS forces it. |
| 8 | **Local-only storage with JSON export/import.** |
| 9 | **Exclude rare goods and commodities prohibited at the station.** |
| 10 | **Single carrier**, many active trades. |
| 11 | **Credit** Spansh, Ardent, EDDN and Frontier in an About screen. |

Earlier-confirmed filters: supply/demand minimum 25k, L or M pad (default L), no surface stations or carriers.

Remaining unknowns are technical and resolved by the Stage 2 spike (§6): Spansh request shape, CORS for both APIs, rate/latency.

---

## 8. Spike results (run 2026-12-25 on GitHub Actions)

The dev sandbox could not reach either API, so the probes were run in a throwaway GitHub Actions job (since removed; results below).

### 8.1 Spansh `POST https://spansh.co.uk/api/stations/search` – confirmed
```json
{
  "reference_system": "Sol",
  "filters": {
    "distance": { "min": "0", "max": "2000" },
    "type": { "value": ["Coriolis Starport","Orbis Starport","Ocellus Starport","Outpost","Asteroid base","Dodec Starport"] },
    "has_large_pad": { "value": true },
    "market_updated_at": { "comparison": ">=", "value": "2026-12-22T00:00:00Z" },
    "market": [ { "name": "Gold", "supply": { "comparison": "<=>", "value": [25000, 100000000] } } ]
  },
  "sort": [ { "market_buy_price": [ { "name": "Gold", "direction": "asc" } ] } ],
  "size": 25, "page": 0
}
```
Sell side: `demand` instead of `supply`, and `market_sell_price` with `"direction":"desc"`.

| Need | Result |
|---|---|
| Supply / demand minimum per commodity | **Works** (`market:[{name, supply\|demand:{comparison:"<=>",value:[min,max]}}]`) |
| Best price ordering per commodity | **Works** (`market_buy_price` asc / `market_sell_price` desc) |
| Within 2,000 ly of Sol (bubble) | **Works** (`distance` + `reference_system`) |
| Large pad | **Works** (`has_large_pad`) |
| Medium pad | `medium_pads`/`large_pads` numeric filters **silently ignored** (tried `{min}` and `{comparison,value}`) → filter client-side using `large_pads`/`medium_pads` in each record |
| Data age | **Works**: `market_updated_at: {comparison:">=", value: ISO}` (or `"<=>"` with a `[from,to]` pair). `{min,max}` is ignored. Needed: unfiltered results included data 40+ days old |
| Exclude carriers / surface / colonisation ships | **Use a `type` allow-list** (above). `is_planetary:false` alone let a "System Colonisation Ship" through with a fake 999,999 demand |
| Multiple commodities in one query / `buy_price` inside market filter / `fields` / `include` | **Not supported** (silently ignored) |
| Unknown filter keys | **Silently ignored – never assume a filter worked; verify by result count/content** |
| Response | `{count (capped 10000), results[], reference{}, search{}}`; each station has `name, system_name, system_x/y/z, type, large_pads, medium_pads, distance, distance_to_arrival, market_updated_at, market[{commodity,category,buy_price,sell_price,supply,demand,is_rare?}]` – the **entire market** (~350 rows) |
| Payload | ~65 KB raw / **~9–12 KB gzipped per station**; 5 stations ≈ 63 KB gz; 100 stations ≈ 860 KB gz |
| Latency | 0.4–3.5 s per query |
| Rate limits | none observed (no headers) |
| **CORS** | **None** (no `Access-Control-*` headers; OPTIONS returns 204 without them) → **cannot be called from a browser page** |

Pagination uses `page` (`from` in response); `searchable_fields`/`sortable_fields` list the valid fields.

### 8.2 Ardent – currently unusable
* CORS is enabled (reflects the origin), `GET /v2/version`, `/v2/commodities` and `/v2/system/name/Sol` work.
* **Every market endpoint returned HTTP 500** (`commodity/name/gold/exports`, `…/nearby/exports|imports` with and without parameters, `system/.../commodities`).
* `/v2/commodities` data timestamp is **2026-09-07** (README says daily) and `Sol` `updatedAt` is 2023 → the backend looks stalled/degraded.
* **Decision: drop Ardent as a source** (re-test later; keep the provider interface so it can return).

### 8.3 Consequence: architecture change – "data pipeline on GitHub Actions"
A browser (GitHub Pages) cannot read Spansh responses (no CORS; `no-cors` gives opaque responses; JSONP/iframe tricks need the API's cooperation; Pages cannot proxy). Options:

| Option | Verdict |
|---|---|
| **Scheduled GitHub Action fetches Spansh, reduces it to a small JSON, publishes it with the PWA on Pages; the app loads the JSON same-origin** | **Recommended.** No server you run, free (public repo), one polite fetch instead of one per user, tiny download for the phone. Cost: data age = last scheduled run (hourly), no on-demand refresh. |
| Capacitor APK with native HTTP | Works (no CORS), but each phone downloads many MB and hits Spansh directly; needs Android build/signing. Kept as an alternative. |
| Third-party CORS proxy | Rejected (reliability/privacy). |
| Own Cloudflare Worker proxy | Rejected: you said no server infrastructure. |

**Pipeline (runs hourly; ~60–250 requests):**
1. Commodity list: read once from a Spansh station market (includes `is_rare`, category); drop rares.
2. Stage 1 – for each commodity, 2 queries with `size:1` (best buy, best sell; ~4 KB gz each) → rank by spread.
3. Stage 2 – for the top ~25 commodities, 2 queries with `size:~30` (bubble 2,000 ly, type allow-list, supply/demand ≥ a floor of 10k, `market_updated_at` ≤ 7 days) → ~200 KB gz each.
4. Strip each station to the one relevant market row + station fields → `data/market.json` (a few hundred KB) + `generatedAt`; deploy to Pages.
5. The app (client-side): applies user settings (min supply/demand ≥ floor, L/M pad, max age ≤ 7 days, radius), pairs buy→sell stations via coordinates, applies loader/unloader/carrier maths. Settings cannot go below the pipeline floors (10k, 7 days) – shown in the UI.

**Gotchas:** GitHub disables scheduled workflows after 60 days without repo activity (keep a keep-alive commit/action); scheduled runs can be delayed; Actions approval is needed for runs on Copilot-authored pushes until the workflow is on `main`; do not hammer Spansh (hourly, small bursts, descriptive User-Agent, consider a short delay between calls).

### 8.4 Updates to earlier decisions
* Decision 7 (platform): **PWA on GitHub Pages + scheduled GitHub Actions data pipeline** (no APK needed; Capacitor remains a fallback).
* Source: **Spansh only** for now (Ardent down); Ardent optional later.
* Settings affected: add read-only info "data generated at …"; pipeline floors for supply/demand (10k) and age (7 days).

### 8.5 Spansh trade endpoints (round 3) – evaluated, not suitable
Probed `POST /api/trade/loops` and `POST /api/trade/route` (form-encoded; queue a job → poll `GET /api/results/{job}`; 2.4–4.6 s end to end, no CORS either).

| Endpoint | Finding |
|---|---|
| `trade/loops` | **Round trips only** (`loop_size` 2–5 stations, each loop's hops go A→B and back), ranked by loop profit, **max 50 loops** (`top`). `min_supply` only – **no demand minimum**, `requires_large_pad` flag only (**no medium-pad option**). `near_market_id`/`within`/`max_hop_distance` made no visible difference to the top result (galaxy-wide, 2,000 ly, 5,000 ly and unlimited hop all returned the same best loop), so range behaviour is unverified and not controllable enough. Hops are one-way legs we could mine, but only the top 50 two-way loops are ever returned. |
| `trade/route` | Needs a **starting station** and returns **one** best commodity for that station (max_hops 1), optimised for total profit with the given cargo (picked 61 cr → 762 cr Biowaste, 701 cr/t × 25,000 t) rather than profit per tonne. Would need one job per candidate station. `max_hop_distance` 0 = unlimited. |
| `trade/enroute` | Needs fixed start and end stations; not applicable. |

Both endpoints' results are shaped as `{market_id, station, system, x, y, z, distance_to_arrival, market_updated_at (epoch seconds)}` plus per-commodity `source_commodity`/`destination_commodity` prices. **Conclusion: keep the commodity-based station search (§8.1) as the data source**; the trade endpoints cannot express one-way trades with a supply/demand minimum and medium pads.

**Data quality:** high prices (e.g. Silver at ~49k) are legitimate – no outlier filtering. The app only surfaces data age (badges + max-age setting). The colonisation-ship fake demand is handled by the station `type` allow-list.

### 8.6 15-minute refresh
Feasible: shortlist (stage 1) hourly or daily, stage 2 every 15 minutes (~50 queries/run, ~200 per hour, ≤10 MB gz per run). Scheduled workflow builds the app + data and deploys to Pages (no commits per run). Note GitHub cron can be delayed; use a descriptive User-Agent.

### 8.7 Hosting change: Cloudflare Pages
The repo is private on a free GitHub plan, where GitHub Pages isn't available (and Pro would still publish a public site). Hosting moved to **Cloudflare Pages** (free, unlimited bandwidth; direct-upload deploys from the 15-minute Action via `wrangler pages deploy`). Netlify's free credit budget (~15 credits per deploy of 300/month) can't sustain 96 deploys/day. This supersedes the "GitHub Pages" references above; Spansh/CORS reasoning is unchanged (the app and data are still same-origin).

---

## 9. Investigation: carrier line-of-sight / occlusion (not recommended)

**Question:** can the app tell whether a fleet carrier is occluded from a station (a body in the way), and time when that starts/ends?

**What would be needed:** 3D positions of the carrier, the station and the occluding body, plus body radii and orbital motion over time.

| Input | Available? |
|---|---|
| Body radius, orbital elements (semi-major axis, eccentricity, period, epoch) | Yes, via Spansh system/galaxy dumps and EDSM for scanned bodies. Many bodies are unscanned. |
| Station position in the system | **No.** The game journal only gives the station's distance from the arrival star and the orbited body; orbital-station orbit phase/height are not published. |
| Carrier position in the system | **No.** The journal/EDDN carrier events give only the system (and the carrier's "Docked" market), never coordinates inside the system. Carriers sit at an arbitrary spot near a body. |
| Carrier jump timing | Only the scheduled jump time the owner sets in-game; not public via Spansh/EDDN in a reliable form. |

**Conclusion:** without the carrier's and station's real in-system coordinates the geometry cannot be computed; any answer would be a guess, and a wrong "clear/occluded" is worse than none. Bodies also need per-system data (one large request per system) which adds API load for little reliable value. **Do not implement.** A cheap, honest alternative is to show, for each station, which body it orbits and its distance from arrival so the pilot can judge. Revisit only if Frontier publishes carrier coordinates.

## 10. Watchlist, alerts and live trade status

**Decisions:** occlusion is dropped (§9). Background push notifications are dropped; the Watchlist tab shows a bell icon when any watch has matches.

**Watchlist data (local-only approach).** The pipeline cannot know a user's watches, so it publishes a representative `watch.json`: for every non-rare commodity outside the *Minerals* (mined-only) and *Salvage* categories, the best 5 stations (lowest buy / highest sell price, data ≤ 3 days old, bubble only) for each combination the app offers:

- side: buy / sell (2)
- pad: any or large (2) – Spansh can only filter on "has a large pad"
- minimum supply/demand tier: 5,000 / 25,000 / 50,000 t (3)

That is 12 queries per commodity; at roughly 70 commodities, ~840 queries per rebuild. The rebuild runs about **hourly** (other 15-minute runs reuse the published copy, like the shortlist), i.e. ~0.25 requests/second averaged over the hour, on top of the ~50 queries of the regular refresh. The app evaluates each watch against this file; thresholds, pad and tiers outside the offered values are not possible by design (the create form uses fixed drop-downs).

**Live trade status (progress/warnings).** The UI is built (`Trades` takes optional live data) but not yet wired to data. Needs, per active trade: current price/supply/demand at the two stations and the carrier's own market entry. Carrier lookups by callsign in the Spansh station search are being verified (the first spike attempt returned HTTP 400; see the second spike). Options for feeding it without per-user backend: widen `market.json`, or a caching Worker lookup.

### 10.x Watchlist scale and narrowing (revised)

- First design: 131 commodities × 12 queries ≈ 1,572 queries (~22 min) per hourly rebuild; it blocked the 15-minute refresh. Replaced.
- Now: about 40 commodities × 8 queries (2 sides × 2 pad options × floors "any" and 10k, size 40). The 25k/50k tiers are cut from the 10k results. Stations are pooled per side and lists hold indices. Each run refreshes only the stalest commodities (~80 queries, ~0.08 req/s sustained), so every commodity is about an hour old at worst.
- Narrowing: Minerals (mined-only), Salvage and rare goods are excluded. Kept: seeded goods (Agronomic Treatment, Tritium, Gold, Silver, Palladium, Platinum, Osmium), the current top-25 spreads, and any commodity whose best buy→sell spread reached 20,000 cr/t within 14 days (`stats.json`, sampled every 6 h). A snapshot alone would drop volatile goods such as Agronomic Treatment.
- Active trades read the freshest station copy from `market.json`, then the watchlist pool. If absent from both, a warning is shown and the figures are marked unknown ("last seen …").
- Carrier progress: one name query per run for the callsigns in the `CARRIER_IDS` repo variable, written to `carriers.json`.

### 10.y Carrier registry (D1)

- The app POSTs the user's carrier ID to the scheduler Worker (`/carriers`); the Worker upserts `(id, last_seen)` into D1 and only writes again after 23 h, so a user costs about one row write per day (free tier: 100k/day). IDs unseen for 14 days are deleted by the cron. No IP, headers or device data are read or stored.
- The cron passes the active IDs as a `carriers` input of the `deploy.yml` dispatch (no read endpoint, no extra secret). The pipeline queries Spansh by name in batches of 50 (about one query per 50 users per run) with `type = Drake-Class Carrier`.
- Risks: anyone can register arbitrary valid-format IDs (they cost Spansh batch capacity and D1 writes, but not per-IP data). Mitigations: strict format validation, 23 h write throttle, 2,000-ID dispatch limit. A rate limit or Turnstile check can be added if abused.

## 11. Spike: carrier traffic around a station, and supply depletion estimates

**Status: both recommendations are now implemented** (`pipeline/build-data.mjs` writes `traffic.json` and `supply.json`; `src/lib/insights.ts` and `src/components/Insights.tsx` show the hints). Measured on a full pipeline run on Actions: traffic covered 895 systems (276 with carriers) in about 2.5 minutes, so it is rebuilt at most hourly; `supply.json` held 1,433 series in about 100 KB (27 KB gzipped) after the first run and will grow as samples accumulate (capped at 48 samples and 3,000 series). The body warning starts at 12 carriers, "may be full" at 15, and the body limit is 16. Only buy-station supply is tracked (not sell demand).

Round 1 was written without network access. Round 2 ran on GitHub Actions (a throwaway workflow and script, removed again; see this branch's history, run 53221348248 on 2027-01-02); the findings below marked **confirmed** come from that run. Nothing in the app was changed for the spike itself.

### 11.1 Warn when the station's orbital body is busy with carriers

**Goal:** when a trade's buy or sell station orbits a body that already has many fleet carriers parked around it, show a warning.

**Confirmed results**

| Question | Result |
|---|---|
| Does a Spansh carrier record (`stations/search`) carry the orbited body? | **No.** Its fields are `name, type, system_name, system_id64, distance_to_arrival, services, market…, visits_6h/12h/24h/7d/30d/all_time, carrier_docking_access, carrier_name`. No body field. |
| Does the Spansh per-system dump (`/api/dump/{id64}`, about 1 MB for one system; `/api/system/{id64}`, about 16 KB) link a carrier to a body? | **No.** Stations appear in `bodies[].stations` for orbital/surface stations, but the carrier showed up only in the top-level `stations` list, never under a body. |
| Does EDSM `stations?systemName=` list carriers? | **No.** 0 carriers of 22 stations in the test system. It does return `body {id, name}` for normal stations. |
| EDSM `traffic?systemName=` | Works, but gives per-system ship counts only (total/week/day, by ship type), and one call took 17 s. Not carrier-specific. |
| Spansh `visits_*` | Present on carriers **and** stations (6 h to all time). This is a direct per-station traffic number, no extra call needed. |
| What position data does a carrier have? | Only `system_name` and `distance_to_arrival` (ls from the arrival star). Carriers sit at arbitrary distances (0 to 32,000 ls in the sample). |

So carrier body location can't be had from Spansh or EDSM. Only the journal `CarrierJump` event (via EDDN, which needs a permanently running listener) carries `Body`/`BodyID`. Traffic tracking would therefore be a separate service; this spike rules it out for the current hosting.

**Proposed alternative (no new infrastructure):** use `distance_to_arrival` as a proxy for "same body neighbourhood".

1. For each system that hosts a station shown in the trades list, one Spansh query: carriers in that system (`type: Drake-Class Carrier` plus `system_name`; confirmed that this filter works and returned 5 results in under a second).
2. Count carriers whose `distance_to_arrival` is within a tolerance of the station's (say ±5 ls; tunable) and whose `updated_at`/`market_updated_at` is recent. Many carriers are stale, so filter on age or they inflate the count.
3. Publish `traffic.json` (`{ "system/station": { carriers, visits24h } }`) and warn above a threshold. The threshold must be tuned in play. Instance limits of around 32 players suggest 10+ "busy", 20+ "very busy".
4. Word the warning as "N carriers nearby", not "this body is busy". Two bodies at a similar distance from the star would be confused, but the error is on the cautious side.

**Recommendation:** worth a small implementation (about 1 query per shown system per run, about 30 queries). Use `visits_24h` on the station itself as a second signal. Drop EDDN and EDSM traffic.

### 11.2 Rolling window of supply for depletion-time estimates

**Goal:** for a buy station, estimate when the supply of a commodity runs out from how fast it has been falling.

**Proposed design**

1. `supply.json`: per `system/station|commodity`, a list of `[updatedAtHours, supply]` samples, **one per distinct `market_updated_at`** (not one per run, or the flat stretches between player uploads would look like zero depletion). Keep the last 48 samples or 72 h. The pipeline already fetches the previous `stats.json` from Pages and republishes it; use the same pattern.
2. Estimate in the client: least-squares slope over the window; if negative, `hoursLeft = supply / -slope`. Require at least 3 samples over at least 2 h; show sample count as a confidence hint. Reset the window at the latest upward jump in supply.
3. Show it on active-trade buy legs and beside the existing supply warnings.

**Budget at deployment scale**

| Resource | Cost | Limit | Verdict |
|---|---|---|---|
| Spansh requests | **0 extra**: the samples come from markets the pipeline already fetches | none observed; about 1 to 2 s per query | fine |
| Pipeline time | reading and writing one extra JSON file, milliseconds | GitHub Actions is unlimited minutes on public repos | fine |
| Series tracked, narrow (active-trade buy stations plus the top routes) | about 60 series × 48 samples × about 10 B ≈ 30 KB raw | n/a | fine |
| Series tracked, wide (every watchlist station: up to 40 commodities × 10 per list × 2 sides = 800) | ≈ 400 KB raw, roughly 100 to 150 KB gzipped (timestamps compress well) | Pages serves static files free and unlimited; 20,000 files per deployment, this adds 1 | fine, but it makes the phone download heavier |
| Client download | fetched once per session or refresh like the other files | mobile data | use the narrow set, or split per commodity and lazy-load |
| Deploys | unchanged: 96 per day (every 15 min) | see the Pages build-count note in the README | unchanged |

**Caveats**

* Samples are irregular: EDDN updates only arrive when a player opens the market, so updates can be hours apart. Popular stations give good data; quiet ones won't, and the UI should show nothing rather than guess.
* Supply also recovers. Reset the window on an upward jump.
* Our own loading lowers supply at the buy station, so the estimate is circular for our own trade. Exclude our loaded tonnage where carrier progress is known.
* State lives in the published file: if a deploy fails or a run overlaps, a window can be lost. Acceptable (it rebuilds in a few hours).

**Recommendation:** feasible within free-tier budgets, with no additional API load. Start with the narrow series set.
