"use client";
/** Shared pieces copied from the designer files (Group C screens). */
import Link from "next/link";

export const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString();

/** Task-flow header used by designer sub-screens (back / title / right slot). */
export function DesignerSubHeader({ backHref, backLabel, title, right }: {
  backHref: string; backLabel: string; title: string; right?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-dark-surface border-b border-dark-outline-variant">
      <Link href={backHref} aria-label={backLabel} className="w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant flex items-center justify-center">
        <span className="material-symbols-outlined text-[20px]">arrow_back</span>
      </Link>
      <span className="font-title text-title-md">{title}</span>
      {right ?? <span className="w-9 h-9" />}
    </header>
  );
}

export function DesignerBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="px-2 py-0.5 rounded-full bg-dark-surface-container border border-dark-outline-variant">
      <span className="font-label text-label-sm text-dark-primary">{children}</span>
    </span>
  );
}

/** Honest setup/error notice in designer card styling (no fake data). */
export function DesignerNotice({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <section className="rounded-xl bg-dark-surface-container border border-brand-gold/40 p-gutter-lg">
      <p className="font-title text-title-md text-brand-gold">Setup required</p>
      <p className="font-body text-body-md text-dark-on-surface-variant mt-1">{message}</p>
    </section>
  );
}
