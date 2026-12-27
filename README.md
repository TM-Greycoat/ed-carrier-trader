# ED Carrier Trader

A mobile-friendly web app (installable PWA) for planning and tracking **Elite Dangerous fleet carrier trades**.

It finds buy → sell routes between stations near the bubble, suggests carrier buy/sell prices that leave a fair profit for the haulers who load and unload your carrier, and keeps a record of your trades.

**Live app:** https://ed-carrier-trader.pages.dev

## Features

- **Trade opportunities** – best commodity routes, Inara-style, filterable by distance, pad size (L/M), minimum supply/demand and data age.
- **Watchlist** – watch a commodity for a buy price below / sell price above your threshold (optional pad size and minimum supply/demand of any, 10k, 25k or 50k); a bell appears on the tab when something matches.
- **Active trades** – pick a trade, then set confirmed carrier prices and quantity. Sliders suggest recommended carrier buy/sell prices for a chosen hauler profit (10k–30k per unit).
- **Profit breakdown** – loader, unloader and carrier profit for every active and historical trade.
- **Discord messages** – one-tap copy of a load/unload announcement for the Pilots Trade Network.
- **History** – completed trades, with restore and delete.
- **Local-only storage** – settings and trades live in your browser; export/import them as JSON from Settings.

## How it works

- A scheduled GitHub Action (`pipeline/build-data.mjs`) queries the [Spansh](https://spansh.co.uk) station search API server-side, picks the commodities with the biggest price spreads, and writes `market.json`.
- The Action builds the React app and deploys it with that data to Cloudflare Pages, so the phone never calls Spansh directly (Spansh sends no CORS headers) and API usage stays small.
- Watchlist data (`watch.json`: best stations per commodity for each pad/stock tier) covers about 40 commodities and is refreshed on rotation, so each commodity is updated roughly hourly (about 80 Spansh queries per run). The list is narrowed to seeded high-value goods, the current top spreads, and anything whose best spread reached 20k/t in the last 14 days (`stats.json`).
- Active-trade progress needs your carrier tracked: set the repository secret (or variable) `CARRIER_IDS` (comma-separated, e.g. `ABC-123`) and your carrier ID in Settings. The progress bars are hidden unless your carrier ID in Settings matches a tracked carrier. Stations that drop out of both the top-30 and watchlist data are flagged as unknown.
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
