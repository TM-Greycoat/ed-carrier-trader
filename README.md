# ED Carrier Trader

A mobile-friendly web app (installable PWA) for planning and tracking **Elite Dangerous fleet carrier trades**.

It finds buy → sell routes between stations near the bubble, suggests carrier buy/sell prices that leave a fair profit for the haulers who load and unload your carrier, and keeps a record of your trades.

**Live app:** https://ed-carrier-trader.pages.dev

## Features

- **Trade opportunities** – best commodity routes, Inara-style, filterable by distance, pad size (L/M), minimum supply/demand and data age. A view switcher offers experimental layouts: a list, tiles for wide screens, and grouped cards that merge routes sharing a buy station and list each sell station once (pick the pairing by hand, or auto-pair by total profit, profit per tonne, distance, demand or freshness). Trades you already have active can be marked as an outline, a badge or dimmed.
- **Watchlist** – one card per commodity combines buy and sell watches, with blue buy and green sell thresholds that light up when markets match. Prices appear side by side on desktop; on mobile, tap a threshold indicator to switch sides. An unset side shows its best market using the existing watch's pad/stock filters, with an "+ Alert" button to set its threshold. Deleting a watch is done from its edit form. Watches support optional pad size and minimum supply/demand of any, 10k, 25k or 50k; a bell appears on the tab when something matches. Matches are ordered by best price, then latest update; the first 3 per watch are shown, with a button to reveal the rest. Station names are preceded by an icon for the station type. The new-watch form shows buy and sell thresholds side by side with the current best (and its system) and average price. Watchlist prices are topped up with the newer trade-route data where the same commodity appears there.
- **Active trades** – pick a trade, then set confirmed carrier prices and quantity. Sliders suggest recommended carrier buy/sell prices for a chosen hauler profit (10k–30k per unit).
- **Profit breakdown** – loader, unloader and carrier profit for every active and historical trade.
- **Discord messages** – one-tap copy of a load/unload announcement for the Pilots Trade Network.
- **History** – completed trades in a sortable table (newest first). Columns drop out as the screen narrows (phones show date, commodity, quantity and carrier profit); details, restore and delete sit behind the ⋯ button on each row.
- **Settings** – tabs at the top or bottom, five colour themes, a default carrier margin (10k) that sets the starting loader/unloader prices (the rest of the spread is split evenly, in 1k steps), and carrier service toggles that work out your available cargo capacity.
- **Carrier crowding**: a station shows a warning when 12 or more recently active carriers sit at about the same distance from the star (an orbital body holds 16). Spansh gives no carrier body, so this is an approximation.
- **Depletion estimates**: buy stations show when their supply should run out (and sell stations when demand fills) from the recent market updates the pipeline records, on trade cards, active trades and the watchlist.
- **Copy system names** – tap any system name to copy it.
- **Local-only storage** – settings and trades live in your browser; export/import them as JSON from Settings.

## How it works

- A scheduled GitHub Action (`pipeline/build-data.mjs`) queries the [Spansh](https://spansh.co.uk) station search API server-side, picks the commodities with the biggest price spreads, and writes `market.json`.
- The Action builds the React app and deploys it with that data to Cloudflare Pages, so the phone never calls Spansh directly (Spansh sends no CORS headers) and API usage stays small.
- Watchlist data (`watch.json`: best stations per commodity for each pad/stock tier) covers about 40 commodities and is refreshed on rotation, so each commodity is updated roughly hourly (about 80 Spansh queries per run). The list is narrowed to seeded high-value goods, the current top spreads, and anything whose best spread reached 20k/t in the last 14 days (`stats.json`).
- Active-trade progress: enter your carrier ID in Settings. The app registers just the ID with the scheduler Worker (Cloudflare D1: ID + last-seen time, deleted after 14 days without contact; no IPs or other data). The Worker passes the registered IDs to the data workflow, which looks them up in batches of 50 per Spansh query and publishes `carriers.json`. The progress bars only show when your ID is in that file. `CARRIER_IDS` (repo secret or variable) can still seed extra IDs. Stations that drop out of both the top-30 and watchlist data are flagged as unknown.
- A tiny Cloudflare Worker (`worker/`) triggers the Action every 15 minutes, because GitHub's own `schedule` trigger is unreliable. The workflow's hourly schedule stays as a fallback.

Market data originates from players via [EDDN](https://eddn.edcd.io) and is provided by Spansh. See [`docs/research.md`](docs/research.md) for the research and design decisions.

## Tech stack

React, TypeScript, Vite, `vite-plugin-pwa`, Vitest. Hosted on Cloudflare Pages; refreshed by GitHub Actions and a Cloudflare Worker.

## Development

```
npm install
npm test          # profit/filter logic
npm run data      # fetch Spansh data into public/data
npm run dev       # dev server
npm run build
```

## Deploying your own copy

1. Fork the repo.
2. Add repository secrets `CLOUDFLARE_API_TOKEN` (permissions: Account → Cloudflare Pages → Edit and Workers Scripts → Edit) and `CLOUDFLARE_ACCOUNT_ID`.
3. Optionally set the repository variable `CF_PROJECT` (default `ed-carrier-trader`; the site is served at `https://<project>.pages.dev`).
4. For the 15-minute refresh, create a fine-grained GitHub token for the repo with **Actions: Read and write**, save it as the secret `DISPATCH_PAT`, then run the *Deploy scheduler worker* workflow once.
5. Run the *Deploy* workflow.

### Free-tier notes

- Cloudflare Pages: unlimited static requests/bandwidth, 20,000 files per deployment (this uses ~12). Builds happen on GitHub, and Direct Upload deploys are not believed to count toward the 500 builds/month; if they do, lengthen the Worker cron.
- Cloudflare Workers: one cron every 15 minutes is far below the free limits.
- GitHub Actions: minutes are unlimited for public repositories.

## Disclaimer

Unofficial fan project, not affiliated with Frontier Developments. Elite Dangerous is a trademark of Frontier Developments plc.

## Carrier registry setup

1. Give the Cloudflare API token the **D1: Edit** permission (the Worker deploy workflow creates the `ed-carrier-trader` database, applies `worker/migrations` and binds it as `DB`).
2. After the Worker deploys, set the repo **variable** `REGISTRY_URL` to the Worker URL (`https://ed-carrier-trader-scheduler.<your-subdomain>.workers.dev`, printed by `wrangler deploy`), then re-run the Build & deploy workflow so the app is built with it. Without it, registration is skipped.
