# ed-carrier-trader
## Development

```
npm install
npm test          # profit/filter logic
npm run data      # fetch Spansh data into public/data (needs network access to spansh.co.uk)
npm run dev       # PWA dev server
npm run build
```

`.github/workflows/deploy.yml` rebuilds the market data every 15 minutes and deploys the PWA + data to GitHub Pages
(enable **Settings → Pages → Source: GitHub Actions**). See `docs/research.md` for the design.
