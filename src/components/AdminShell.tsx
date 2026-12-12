"use client";
import Link from "next/link";
const LINKS = [["/admin","Overview"],["/admin/tasks","Tasks"],["/admin/revenue","Revenue & reserve"],["/admin/users","Users"],["/admin/seasons","Seasons"],["/admin/announcements","Announcements"],["/admin/fraud","Fraud & referrals"],["/admin/system","System"]];
export default function AdminShell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-6xl px-5 py-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-black"><span className="grad-text">AIME</span> Admin</h1>
    <nav className="flex flex-wrap gap-3 text-sm text-white/70">{LINKS.map(([href, t]) => <Link key={href} href={href}>{t}</Link>)}</nav></header>
    <p className="mt-2 text-xs text-white/50">Protected server-side (Telegram session + admin role / owner allowlist). No browser PIN. Every action is audit-logged.</p>
    <main className="mt-5 space-y-4">{children}</main></div>;
}
