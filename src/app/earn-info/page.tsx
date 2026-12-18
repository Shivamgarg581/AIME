import Link from "next/link";
import WebsiteShell from "@/components/WebsiteShell";
import { BOT_URL } from "@/lib/public-data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "How to Earn AIME Points — Tasks, Games, Ads & Referrals",
  description:
    "Ways to earn AIME Points in the Telegram Mini App: check-in, missions, 15 skill games, verified rewarded ads and referrals. Points are not cryptocurrency and no earning is guaranteed.",
  path: "/earn-info",
});

/** Existing earn-info content restyled in the designer public-website system. */
export default function EarnInfo() {
  const methods: [string, string][] = [
    ["smart_display", "Daily check-in + streaks"],
    ["task_alt", "Daily/weekly missions"],
    ["quiz", "Quizzes & education"],
    ["poll", "Surveys & feedback"],
    ["handshake", "Sponsored partner tasks"],
    ["smart_display", "Rewarded ads (provider-verified)"],
    ["sports_esports", "15 skill games"],
    ["group_add", "Referrals (verified friends)"],
    ["emoji_events", "Achievements & seasonal events"],
    ["redeem", "Redeem codes"],
    ["diversity_3", "Community contributions"],
  ];
  return (
    <WebsiteShell>
      <section className="max-w-6xl mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
        <div>
          <span className="font-label text-label-sm text-brand-lime">EARNING ECOSYSTEM</span>
          <h1 className="font-headline text-headline-lg">How to earn</h1>
          <p className="font-body text-body-lg text-dark-on-surface-variant max-w-prose mt-gutter-sm">
            More verified work = more points. There is no universal daily cap; each activity has its own verification, advertiser and anti-abuse limits.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-md">
          {methods.map(([icon, m]) => (
            <div key={m} className="rounded-xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
              <span className="material-symbols-outlined text-brand-lime text-[26px]">{icon}</span>
              <h2 className="font-title text-title-md">{m}</h2>
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-dark-on-surface-variant">
            Estimated allocation = your verified points ÷ total eligible community points × community reserve. Estimates come from real settled revenue, and points are not cryptocurrency.
          </p>
          <div className="flex flex-wrap items-center gap-gutter-md">
            <a href={BOT_URL} className="px-gutter-xl py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container inline-flex items-center gap-gutter-sm">
              <span className="font-label text-label-lg">Start Earning on Telegram</span>
            </a>
            <Link href="/app/earn" className="px-gutter-xl py-gutter-md rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
              <span className="font-label text-label-lg">Open Earn Hub</span>
            </Link>
          </div>
        </div>
      </section>
    </WebsiteShell>
  );
}
