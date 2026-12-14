"use client";
/**
 * Notifications & Support — designer layout from
 * aime_notifications_support.html wired to real data:
 * GET/POST /api/notifications (list + mark read) and
 * GET/POST /api/support (real support_tickets rows). Mock alerts and
 * the demo ticket number are replaced with real rows / empty states.
 */
import { useState } from "react";
import { postJson, useApi } from "@/components/ui";
import { DesignerNotice, DesignerSubHeader } from "@/components/designer";

const TOPICS = ["Missing Task / Ad Reward", "Account Verification Appeal", "Bug Report"] as const;
const TYPE_ICONS: Record<string, string> = {
  reward: "redeem", streak: "local_fire_department", milestone: "rocket_launch",
  announcement: "campaign", level: "military_tech", task: "task_alt",
  referral: "group_add", season: "rocket_launch", system: "info",
};

export default function NotificationsSupport({ showFaq = false }: { showFaq?: boolean }) {
  const notifications = useApi<any>("/api/notifications");
  const tickets = useApi<any>("/api/support");
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [details, setDetails] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const list: any[] = notifications.data?.notifications ?? [];
  const unread = notifications.data?.unread ?? 0;

  async function markRead(id?: string) {
    await postJson("/api/notifications", id ? { id } : { all: true });
    notifications.reload();
  }
  async function submit() {
    setBusy(true); setMsg("");
    const { json } = await postJson("/api/support", { topic, details: details.trim() });
    setBusy(false);
    if (json.ok) {
      setMsg(`Ticket #${String(json.ticket.id).slice(0, 8)} logged. Status: ${json.ticket.status}.`);
      setDetails("");
      tickets.reload();
    } else setMsg(json.message ?? "Could not submit your ticket. Please describe the issue in a few words.");
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <DesignerSubHeader backHref="/app" backLabel="Back to Home" title="Notifications & Support" />

      <section className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h1 className="font-headline text-title-lg">Recent Alerts</h1>
          {unread > 0 && (
            <button type="button" onClick={() => markRead()} className="font-label text-label-md text-brand-cyan">
              Mark all read ({unread})
            </button>
          )}
        </div>
        {notifications.error ? <DesignerNotice message={notifications.error} /> : (
          <div className="rounded-xl bg-dark-surface-container border border-dark-outline-variant divide-y divide-dark-outline-variant">
            {list.length === 0 ? (
              <div className="p-gutter-md flex items-start gap-gutter-md">
                <span className="material-symbols-outlined text-brand-lime text-[20px] mt-0.5">notifications</span>
                <div>
                  <h2 className="font-title text-title-md">Nothing yet</h2>
                  <p className="font-body text-body-md text-dark-on-surface-variant">
                    Task approvals, level-ups, season updates and announcements will appear here from your real account activity.
                  </p>
                </div>
              </div>
            ) : list.map((n: any) => (
              <button key={n.id} type="button" onClick={() => !n.read_at && markRead(n.id)}
                className="w-full p-gutter-md flex items-start gap-gutter-md text-left">
                <span className={`material-symbols-outlined text-[20px] mt-0.5 ${n.read_at ? "text-dark-on-surface-variant" : "text-brand-lime"}`}>
                  {TYPE_ICONS[n.type] ?? "notifications"}
                </span>
                <span className="flex-1">
                  <span className="font-title text-title-md block">{n.title}</span>
                  {n.body && <span className="font-body text-body-md text-dark-on-surface-variant block">{n.body}</span>}
                  <span className="font-label text-label-sm text-dark-on-surface-variant block">
                    {new Date(n.created_at).toLocaleString()}{n.read_at ? "" : " · Unread"}
                  </span>
                </span>
                {!n.read_at && <span className="w-2 h-2 rounded-full bg-brand-lime mt-2 shrink-0" aria-label="Unread" />}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg">Support &amp; Verification Appeal</h2>
        <div className="flex flex-col gap-gutter-sm">
          <label htmlFor="ticket-topic" className="font-label text-label-md">Topic</label>
          <select id="ticket-topic" value={topic} onChange={(e) => setTopic(e.target.value)}
            className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant px-gutter-md py-gutter-sm text-dark-on-surface">
            {TOPICS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-gutter-sm">
          <label htmlFor="ticket-msg" className="font-label text-label-md">Details</label>
          <textarea id="ticket-msg" rows={3} value={details} onChange={(e) => setDetails(e.target.value)}
            placeholder="Describe your issue..."
            className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant px-gutter-md py-gutter-sm text-dark-on-surface" />
        </div>
        <button type="button" onClick={submit} disabled={busy || details.trim().length < 5}
          className="w-full py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container disabled:opacity-60">
          <span className="font-label text-label-lg">{busy ? "Submitting…" : "Submit Support Ticket"}</span>
        </button>
        {msg && <p className="font-label text-label-md text-success">{msg}</p>}
        {(tickets.data?.tickets ?? []).length > 0 && (
          <div className="flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md">Your Tickets</h3>
            {tickets.data.tickets.map((t: any) => (
              <div key={t.id} className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div>
                  <p className="font-body text-body-md">{t.subject}</p>
                  <p className="font-label text-label-sm text-dark-on-surface-variant">
                    #{String(t.id).slice(0, 8)} · {new Date(t.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span className="px-gutter-sm py-0.5 rounded-full bg-dark-surface-container-high text-dark-primary shrink-0">
                  <span className="font-label text-label-sm">{t.status}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {showFaq && (
        <section className="rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">Help &amp; Transparency FAQ</h2>
          <p className="font-body text-body-md text-dark-on-surface-variant"><b className="text-dark-on-surface">Are points crypto?</b> No. AIME Points are platform points. The AIME token exists on Solana Mainnet (mint HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9), but points stay separate until a published, revenue-funded distribution.</p>
          <p className="font-body text-body-md text-dark-on-surface-variant"><b className="text-dark-on-surface">How do rewards work?</b> Estimates depend on settled revenue and total eligible points. Nothing is guaranteed.</p>
          <p className="font-body text-body-md text-dark-on-surface-variant"><b className="text-dark-on-surface">How do I join Season 1?</b> Open @OfficialAimeBot, sign in, and earn verified points from check-in, Tap &amp; Earn, tasks, games and referrals. There is no separate registration fee — never pay anyone to join.</p>
          <p className="font-body text-body-md text-dark-on-surface-variant"><b className="text-dark-on-surface">Who is eligible for the airdrop?</b> Active accounts with verified points and a linked, ownership-verified Solana wallet, after anti-fraud review. Bots and duplicate accounts are excluded.</p>
          <p className="font-body text-body-md text-dark-on-surface-variant"><b className="text-dark-on-surface">When is the snapshot / distribution?</b> No snapshot or claim date is confirmed yet. Rules are published before any snapshot, and date changes are announced with reasons in @aime_announcements.</p>
          <p className="font-body text-body-md text-dark-on-surface-variant"><b className="text-dark-on-surface">How is allocation calculated?</b> By your verified points as a share of all eligible community points, under the approved tokenomics plan (50% community pool) and available funding. Estimates in the app are scenarios, not a promised amount.</p>
          <p className="font-body text-body-md text-dark-on-surface-variant"><b className="text-dark-on-surface">Wallet safety:</b> Never share seed phrase, private key or OTP. AIME will never ask for them.</p>
          <p className="font-body text-body-md text-dark-on-surface-variant"><b className="text-dark-on-surface">Support tickets</b> are stored in the database (support_tickets) once the backend is connected.</p>
        </section>
      )}
    </div>
  );
}
