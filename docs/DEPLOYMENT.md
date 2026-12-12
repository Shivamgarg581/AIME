# Deployment (Vercel + free tiers)

1. Push this repo to GitHub (owner action; no remote is configured here).
2. Vercel → Import project → framework Next.js → add every `.env.example`
   variable with real values → Deploy.
3. Set `NEXT_PUBLIC_APP_URL` to the production domain; re-point the Telegram
   Mini App + webhook (docs/TELEGRAM.md).
4. Supabase: run migrations on the production project before first deploy.

## Free-tier limits to watch (check current provider pages)
- Vercel Hobby: personal/non-commercial use, bandwidth + function limits —
  a revenue product may need Pro.
- Supabase Free: limited DB size/connections, project pauses after
  inactivity; upgrade before public growth.
- Telegram Bot API: free; Mini App hosting is your web deployment.
- Ad networks: revenue share + minimum payouts vary; settlement is not instant.

## Production checklist
- [ ] Real lawyer-reviewed Terms/Privacy (current pages are summaries)
- [ ] SESSION_SECRET + webhook secret rotated, service-role key server-only
- [ ] Admin ids set; test admin access denied for normal users
- [ ] Test duplicate task/ad/game claims credit once
- [ ] Backups enabled on Supabase; error monitoring connected
- [ ] No mainnet token until tokenomics + legal/security review approved
