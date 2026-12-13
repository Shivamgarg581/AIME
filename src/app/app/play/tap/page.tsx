"use client";
import Link from "next/link";
import TapEarn from "@/components/TapEarn";

export default function TapPage() {
  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between px-page-margin py-gutter-md bg-dark-surface border-b border-dark-outline-variant">
        <Link href="/app/play" aria-label="Back to Play Hub"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface">
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </Link>
        <span className="font-title text-title-md">Tap &amp; Earn</span>
        <span className="w-9 h-9" />
      </header>
      <TapEarn />
    </div>
  );
}
