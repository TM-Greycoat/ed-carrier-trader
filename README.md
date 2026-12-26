# ed-carrier-trader
## Development

```
npm install
npm test          # profit/filter logic
npm run data      # fetch Spansh data into public/data (needs network access to spansh.co.uk)
npm run dev       # PWA dev server
npm run build
```

`.github/workflows/deploy.yml` rebuilds the market data every 15 minutes and deploys the PWA + data to Cloudflare Pages.
One-off setup: add repository secrets `CLOUDFLARE_API_TOKEN` (permission: Account → Cloudflare Pages → Edit) and
`CLOUDFLARE_ACCOUNT_ID`; optionally set the repository variable `CF_PROJECT` (default `ed-carrier-trader`, site at `https://<project>.pages.dev`).
See `docs/research.md` for the design.

## Cloudflare Pages free-tier limits

- **Builds (500/month, 1 concurrent):** the Action builds on GitHub and uploads with `wrangler pages deploy` (Direct Upload), so Cloudflare runs no build. Cloudflare's docs don't spell out whether Direct Uploads count towards the 500; community reports say they don't. The 15-minute cadence is ~2,900 deploys/month, so if that ever proves wrong, lower the cron in `.github/workflows/deploy.yml` (every 90 min ≈ 480/month stays under 500).
- **Files (20,000/deployment):** a deployment is ~12 files.
- **Requests/bandwidth:** unlimited for static assets. Deploys are serialised by the workflow's `concurrency` group.
