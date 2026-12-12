"use client";
import Link from "next/link";

/**
 * Shared chrome/helpers for the designer Earn screens (Group B).
 * Markup/classes/copy are the designer's (aime_earn_hub.html etc.);
 * only hrefs and bound values are real.
 */
export const fmt = (n: number) => Math.round(Number(n) || 0).toLocaleString("en-IN");
export const fmtSigned = (n: number) => `${Number(n) > 0 ? "+" : ""}${fmt(n)}`;

export function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "Yesterday";
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export const SOURCE_LABEL: Record<string, string> = {
  task: "Tasks", ad: "Ad Center", game: "Gaming", referral: "Referrals",
  checkin: "Daily Check-in", redeem: "Redeem Code", admin: "Adjustment",
  reversal: "Reversal", achievement: "Achievements",
};
export const sourceLabel = (s: string) => SOURCE_LABEL[s] ?? s;

/** Designer task-card icon/colour treatment, keyed by designer category. */
export const CAT_STYLE: Record<string, { icon: string; box: string; iconClass: string; action: string }> = {
  ads: { icon: "smart_display", box: "bg-brand-lime/15", iconClass: "text-brand-lime", action: "Watch" },
  offerwalls: { icon: "storefront", box: "bg-brand-violet/20", iconClass: "text-dark-primary", action: "Start" },
  missions: { icon: "flag", box: "bg-brand-violet/20", iconClass: "text-dark-primary", action: "View" },
  surveys: { icon: "assignment", box: "bg-brand-gold/15", iconClass: "text-brand-gold", action: "Start" },
  education: { icon: "school", box: "bg-brand-cyan/15", iconClass: "text-brand-cyan", action: "Quiz" },
  partners: { icon: "science", box: "bg-brand-cyan/15", iconClass: "text-brand-cyan", action: "Test" },
  community: { icon: "video_call", box: "bg-brand-violet/20", iconClass: "text-dark-primary", action: "Submit" },
  microtasks: { icon: "fact_check", box: "bg-brand-cyan/15", iconClass: "text-brand-cyan", action: "Start" },
  seasonal: { icon: "celebration", box: "bg-brand-gold/15", iconClass: "text-brand-gold", action: "Play" },
};

/** Map a real DB task onto one of the designer's filter categories. */
export function designerCategory(t: any): string {
  const slug = String(t.category_slug ?? "").toLowerCase();
  const type = String(t.type ?? "").toLowerCase();
  const hay = `${slug} ${type} ${t.slug ?? ""}`;
  if (/offerwall/.test(hay)) return "offerwalls";
  if (/\bad\b|ads|rewarded/.test(hay)) return "ads";
  if (/survey/.test(hay)) return "surveys";
  if (/quiz|lesson|learning|education|course/.test(hay)) return "education";
  if (/partner|testing|testnet|product/.test(hay)) return "partners";
  if (/community|content|referral|social/.test(hay)) return "community";
  if (/microtask/.test(hay)) return "microtasks";
  if (/seasonal|season|challenge|event|campaign/.test(hay) || t.period === "seasonal") return "seasonal";
  return "missions";
}

export function verificationLabel(t: any): string {
  if (t.config?.verificationLabel) return String(t.config.verificationLabel);
  if (t.type === "quiz") return "Quiz Score";
  if (t.verification === "review") return "Mod Review";
  if (t.verification === "external") return "Partner Postback";
  return "Auto Verification";
}

/** Honest loading / setup state in designer card styling (no fake data). */
export function DesignerState({ title, message, backHref = "/app/earn", backLabel = "Back to Earn Hub" }: {
  title: string; message: string; backHref?: string; backLabel?: string;
}) {
  return (
    <>
      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant">
        <Link href={backHref} aria-label={backLabel} className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </Link>
        <span className="font-title text-title-md">{title}</span>
        <span className="w-9 h-9"></span>
      </header>
      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
        <p className="font-body text-body-md text-dark-on-surface-variant">{message}</p>
      </section>
    </>
  );
}
