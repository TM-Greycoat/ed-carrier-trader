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

## 15-minute refresh (scheduler worker)

GitHub's `schedule` trigger is best-effort and frequently skipped, so `worker/` contains a tiny Cloudflare Worker with a
15-minute cron trigger that dispatches `deploy.yml` through the GitHub API (`.github/workflows/deploy-worker.yml` deploys it).
Setup:
1. Add the **Account → Workers Scripts → Edit** permission to the Cloudflare API token (alongside Pages → Edit).
2. Create a fine-grained GitHub PAT for this repository only with **Actions: Read and write**, and save it as the repo secret `DISPATCH_PAT`.
3. Run the *Deploy scheduler worker* workflow once (it also runs when `worker/` changes).
The hourly `schedule` in `deploy.yml` stays as a fallback. The repository is public so Actions minutes are unlimited.
