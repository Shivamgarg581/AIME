"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { inputCls, labelCls, primaryBtnCls, ghostBtnCls, sendJson } from "@/components/admin-ui";

/** Designer: aime_owner_admin_dashboard.html sidebar + top bar + create-task
 *  modal, verbatim classes. The 5 designer tabs map to real admin routes;
 *  Users/Revenue/Announcements are added in the same style so existing
 *  subpages stay reachable. "Demo" badge -> "Live"; Prototype Index -> site. */
const NAV: [string, string, string][] = [
  ["/admin", "dashboard", "Overview & Revenue"],
  ["/admin/tasks", "task_alt", "Tasks & Sponsors"],
  ["/admin/seasons", "rocket_launch", "Airdrop & Reserve"],
  ["/admin/fraud", "security", "Fraud & Audit Logs"],
  ["/admin/system", "smart_toy", "Bot & System Health"],
  ["/admin/users", "group", "Users"],
  ["/admin/revenue", "payments", "Revenue & Allocation"],
  ["/admin/announcements", "campaign", "Announcements"],
  ["/admin/token", "token", "AIME Token"],
  ["/admin/marketing", "hub", "AI Marketing Manager"],
  ["/admin/report", "summarize", "Daily Report"],
  ["/admin/launch", "rocket_launch", "Launch Dashboard"],
];
const TITLES: Record<string, [string, string]> = {
  "/admin": ["Operations & Revenue Control", "Real-time ledger, ad provider settlements, and Season 1 reserve allocation"],
  "/admin/tasks": ["Tasks & Sponsors", "Active task budgets, sponsor campaigns, and submission review"],
  "/admin/seasons": ["Airdrop & Reserve", "Season controls, snapshot readiness, and the community reserve"],
  "/admin/fraud": ["Fraud & Audit Logs", "Anti-fraud queue, referrals, and the admin audit trail"],
  "/admin/system": ["Bot & System Health", "Telegram bot, integrations, and API health"],
  "/admin/users": ["Users", "Registered users, status, and ledger point adjustments"],
  "/admin/revenue": ["Revenue & Allocation", "Settled revenue, reserves, and the future-revenue split"],
  "/admin/announcements": ["Announcements", "Publish updates users see in the Mini App"],
  "/admin/token": ["AIME Token", "Solana Mainnet token creation, cost, sponsorship and treasury"],
  "/admin/marketing": ["AI Marketing Manager", "Social accounts, content drafts, approval workflow and calendar"],
  "/admin/report": ["Daily Report", "Development, revenue and community growth report"],
  "/admin/launch": ["Launch Dashboard", "Users, revenue, treasury, liquidity, exchanges, snapshot and readiness"],
};
// Designer modal categories -> existing task category enums (API maps to slugs).
const CATEGORY_MAP: Record<string, string> = {
  Sponsored: "community", Official: "community", Survey: "survey", Microtask: "other",
};

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Sponsored");
  const [points, setPoints] = useState(1500);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [heading, sub] = TITLES[pathname] ?? TITLES["/admin"];

  async function publishTask() {
    setBusy(true); setMsg("");
    const { json } = await sendJson("/api/admin/tasks", "POST", {
      title, description, category: CATEGORY_MAP[category] ?? "community",
      pointsReward: points, verificationType: "manual", dailyLimitPerUser: 1,
    });
    setBusy(false);
    if (json.ok) {
      setModalOpen(false); setTitle(""); setDescription("");
      router.refresh();
      if (pathname !== "/admin/tasks") router.push("/admin/tasks");
    } else setMsg(json.message ?? "Could not create task. Sign in as admin first.");
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-dark-surface">
      <aside className="lg:w-64 lg:min-h-screen bg-dark-surface-container-lowest border-b lg:border-b-0 lg:border-r border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-lg shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-8 h-8 rounded-md bg-brand-violet flex items-center justify-center">
              <span className="material-symbols-outlined text-light-on-primary text-[18px]">shield_person</span>
            </div>
            <div>
              <span className="font-headline text-title-md block">AIME Admin</span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">Owner Console</span>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-success/15 text-success">
            <span className="font-label text-label-sm">Live</span>
          </span>
        </div>

        <nav aria-label="Admin sections" className="flex lg:flex-col gap-gutter-xs overflow-x-auto">
          {NAV.map(([href, icon, label]) => {
            const active = pathname === href;
            return (
              <Link key={href} href={href}
                className={`flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-lg shrink-0 text-left ${
                  active ? "bg-dark-surface-container-high text-dark-on-surface"
                    : "text-dark-on-surface-variant hover:bg-dark-surface-container"}`}>
                <span className={`material-symbols-outlined text-[18px] ${active ? "text-brand-lime" : ""}`}>{icon}</span>
                <span className="font-label text-label-lg">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto hidden lg:block pt-gutter-md border-t border-dark-outline-variant">
          <Link href="/" className="flex items-center gap-gutter-sm text-dark-on-surface-variant hover:text-dark-on-surface">
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span className="font-label text-label-md">Public Website</span>
          </Link>
          <p className="font-label text-label-sm text-dark-on-surface-variant mt-gutter-sm">
            Protected server-side (Telegram session + admin role / owner allowlist). Every action is audit-logged.
          </p>
        </div>
      </aside>

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-xl min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg">{heading}</h1>
            <p className="font-body text-body-md text-dark-on-surface-variant">{sub}</p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <button type="button" onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary-container text-dark-on-secondary-container">
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span className="font-label text-label-md">New Task</span>
            </button>
          </div>
        </header>
        {children}
      </main>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-dark-surface-container-lowest/90 flex items-center justify-center p-gutter-lg">
          <div className="w-full max-w-lg rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md">Create New Earning Task</h2>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close"
                className="w-8 h-8 rounded-full bg-dark-surface-container-high flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <label htmlFor="new-task-title" className={labelCls}>Task Title</label>
              <input id="new-task-title" type="text" placeholder="e.g. Complete Solana Quiz"
                className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <label htmlFor="new-task-desc" className={labelCls}>Description</label>
              <input id="new-task-desc" type="text" placeholder="What the user must do (min 10 characters)"
                className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <label htmlFor="new-task-cat" className={labelCls}>Category</label>
                <select id="new-task-cat" className={inputCls} value={category}
                  onChange={(e) => setCategory(e.target.value)}>
                  <option>Sponsored</option><option>Official</option>
                  <option>Survey</option><option>Microtask</option>
                </select>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <label htmlFor="new-task-pts" className={labelCls}>Reward (PTS)</label>
                <input id="new-task-pts" type="number" className={`${inputCls} tabular-nums`}
                  value={points} onChange={(e) => setPoints(Number(e.target.value))} />
              </div>
            </div>
            {msg && <p className="font-label text-label-md text-dark-error">{msg}</p>}
            <div className="flex justify-end gap-gutter-sm pt-gutter-sm">
              <button type="button" onClick={() => setModalOpen(false)} className={ghostBtnCls}>
                <span className="font-label text-label-md">Cancel</span>
              </button>
              <button type="button" onClick={publishTask} disabled={busy || title.trim().length < 3}
                className={primaryBtnCls}>
                <span className="font-label text-label-md">{busy ? "Publishing…" : "Publish Task"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
