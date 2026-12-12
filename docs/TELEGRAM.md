# Telegram bot + Mini App configuration

1. In Telegram, open **@BotFather** → `/newbot` → choose name + username.
   Copy the token into `TELEGRAM_BOT_TOKEN` (secret, server-only) and the
   username into `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`.
2. BotFather → `/newapp` (or Bot Settings → Menu Button): create the Mini App
   pointing to your deployed `https://YOUR-DOMAIN/app`, short name `app`
   (must match `NEXT_PUBLIC_TELEGRAM_MINI_APP_SHORT_NAME`).
3. Set commands in BotFather (`/setcommands`):
   `start`, `earn`, `airdrop`, `invite`, `help`.
4. Webhook (after deployment):
   ```bash
   curl "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     -d url="https://YOUR-DOMAIN/api/telegram/webhook" \
     -d secret_token="<TELEGRAM_WEBHOOK_SECRET>"
   ```
5. Referral deep links work as
   `https://t.me/<bot>/<app>?startapp=ref_<CODE>` and `/start ref_<CODE>`.
   Attribution is anti-self-referral and starts `pending` until a qualifying
   activity (see `src/lib/referral.ts`).

Auth security: the server validates `initData` HMAC with the bot token
(`src/lib/telegram.ts`, unit-tested), rejects stale data, then issues an
httpOnly signed session cookie. Points live in Postgres, so accounts follow
users across devices.
