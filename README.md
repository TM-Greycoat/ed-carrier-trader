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
