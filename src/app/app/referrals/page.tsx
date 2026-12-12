"use client";
import { Card, Loading, SetupNotice, useApi } from "@/components/ui";
import QrCode from "@/components/QrCode";
export default function Referrals() {
  const me = useApi<any>("/api/me");
  if (me.loading) return <Loading />;
  if (me.error) return <SetupNotice message={me.error} />;
  const code = me.data.user.referral_code;
  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
  const app = process.env.NEXT_PUBLIC_TELEGRAM_MINI_APP_SHORT_NAME ?? "app";
  const link = bot ? `https://t.me/${bot}/${app}?startapp=ref_${code}` : `${window.location.origin}/app?ref=${code}`;
  return <>
    <h1 className="text-2xl font-black">Referrals</h1>
    <Card className="flex flex-col items-center gap-3"><QrCode value={link} />
      <p className="break-all text-center text-sm text-aime-blue">{link}</p>
      <div className="flex gap-2">
        <button className="grad-btn rounded-xl px-4 py-2 font-semibold" onClick={() => navigator.clipboard?.writeText(link)}>Copy link</button>
        <a className="glass rounded-xl px-4 py-2 font-semibold" href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Join AIME and earn points from tasks and games")}`}>Share on Telegram</a>
      </div>
      <p className="text-xs text-white/55">Rewards only for genuine friends who complete a qualifying activity. Fake/self referrals are rejected.</p></Card>
  </>;
}
