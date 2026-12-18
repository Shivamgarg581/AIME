import WebsiteShell from "@/components/WebsiteShell";

import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Privacy Policy — AIME",
  description: "How AIME collects, uses and protects your data in the Telegram Mini App and on this website.",
  path: "/privacy",
});

const sections: [string, string][] = [
  ["What we collect", "When you open the AIME Mini App, Telegram shares your Telegram user id, first name, username (if set), language and profile photo (if public). We also store your AIME activity: points balance and ledger, tasks, games, referrals, streaks, ad events, wallet address you choose to save, and support messages you send."],
  ["What we never ask for", "We never ask for your Telegram password, OTP, seed phrase, private keys, or deposits. Anyone asking for those in AIME's name is a scammer."],
  ["How we use data", "To run your account, credit points fairly, prevent bots and fraud, show leaderboards, calculate revenue-funded rewards, and improve the app. Our ad partner (Monetag) receive only the identifiers needed to verify an ad view and credit your reward."],
  ["Sharing", "We do not sell personal data. Data is shared only with service providers that run AIME (hosting, database, ad verification) and when required by law."],
  ["Your choices", "You can stop using AIME at any time. To request deletion of your account data, contact support inside the app. Some records (for example fraud-prevention and financial ledger entries) may be kept where legally required."],
  ["Children", "AIME is not directed at children under 13. If you believe a child has provided data, contact support and we will delete it."],
  ["Changes", "If this policy changes, the updated version will be published on this page with a new date."],
];

export default function Privacy() {
  return (
    <WebsiteShell>
      <section className="max-w-4xl mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
        <div>
          <span className="font-label text-label-sm text-brand-lime">AIME</span>
          <h1 className="font-headline text-headline-lg">Privacy Policy</h1>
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
