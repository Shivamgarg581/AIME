import WebsiteShell from "@/components/WebsiteShell";

import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Terms of Use — AIME",
  description: "AIME terms: AIME Points are in-app points, not cryptocurrency; rewards depend on real settled revenue and no earning is guaranteed.",
  path: "/terms",
});

const sections: [string, string][] = [
  ["Points", "AIME Points are in-app points, not cryptocurrency, money, or a promise of future value. The $AIME token exists on Solana Mainnet with no liquidity or market price yet; any airdrop distribution depends on real settled revenue, published rules, legal review and security readiness. Rewards come from real settled revenue, shared by points."],
  ["Fair use", "One account per person. Bots, emulators, fake referrals, artificial ad impressions or clicks, and any attempt to cheat tasks, games or rewards can lead to points removal and account bans."],
  ["Rewards", "Reward amounts, caps, cooldowns and eligibility rules can change. Rewards are funded only from actual settled revenue according to the published allocation."],
  ["Wallet", "If you save a wallet address, you are responsible for its accuracy. Never share your seed phrase or private keys with anyone, including AIME support."],
  ["Availability", "AIME is provided as-is. Features may change, pause, or end. We are not liable for losses from downtime, third-party services, or user error."],
  ["Changes", "If these terms change, the updated version will be published on this page with a new date. Continuing to use AIME means you accept the updated terms."],
];

export default function Terms() {
  return (
    <WebsiteShell>
      <section className="max-w-4xl mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
        <div>
          <span className="font-label text-label-sm text-brand-lime">AIME</span>
          <h1 className="font-headline text-headline-lg">Terms of Use</h1>
          <p className="font-body text-body-md text-dark-on-surface-variant">Last updated: 12 December 2026</p>
        </div>
        {sections.map(([title, body]) => (
          <div key={title} className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg">
            <h2 className="font-headline text-title-lg mb-2">{title}</h2>
            <p className="font-body text-body-md text-dark-on-surface-variant">{body}</p>
          </div>
        ))}
      </section>
    </WebsiteShell>
  );
}
