"use client";
import { useState } from "react";
import { Loading, SetupNotice, useApi, postJson } from "@/components/ui";
import {
  Panel, StatusPill, inputCls, labelCls, primaryBtnCls, ghostBtnCls, sendJson, fmtNum,
} from "@/components/admin-ui";
import {
  ACCOUNT_STATUSES, CONTENT_TOPICS, MARKETING_PLATFORMS, PLATFORM_LABELS,
} from "@/lib/marketing";

/**
 * AIME AI Marketing Manager MVP: account registry, template content
 * generator, owner-approval workflow (draft -> approved -> scheduled ->
 * published, manual mark), content calendar, emergency stop, and honest
 * zero analytics until real metrics are entered / APIs connected.
 * Nothing auto-posts; the owner publishes manually and marks it here.
 */
export default function AdminMarketing() {
  const api = useApi<any>("/api/admin/marketing");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Account form
  const [platform, setPlatform] = useState<string>("telegram_channel");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [url, setUrl] = useState("");
  const [accountStatus, setAccountStatus] = useState<string>("planned");

  // Generator form
  const [genPlatform, setGenPlatform] = useState<string>("telegram_channel");
  const [genTopic, setGenTopic] = useState<string>("welcome");

  // Schedule inputs per draft + published URL per draft
  const [scheduleAt, setScheduleAt] = useState<Record<string, string>>({});
  const [publishedUrl, setPublishedUrl] = useState<Record<string, string>>({});

  // Metrics form
  const [metricAccount, setMetricAccount] = useState("");
  const [metricFollowers, setMetricFollowers] = useState(0);
  const [metricEngagement, setMetricEngagement] = useState(0);

  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;

  const d = api.data;
  const accounts: any[] = d.accounts ?? [];
  const drafts: any[] = d.drafts ?? [];
  const schedule: any[] = d.schedule ?? [];
  const summary = d.summary ?? {};
  const draftTitle = (id: string) => drafts.find((x) => x.id === id)?.title ?? "Draft";

  async function act(fn: () => Promise<{ json: any }>, done: string) {
    setBusy(true); setMsg("");
    const { json } = await fn();
    setBusy(false);
    setMsg(json.ok ? done : json.message ?? "Failed");
    api.reload();
    return json;
  }

  const patchDraft = (id: string, patch: Record<string, unknown>, done: string) =>
    act(() => sendJson("/api/admin/marketing/drafts", "PATCH", { id, ...patch }), done);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {msg && <Panel><p className="font-label text-label-md text-success">{msg}</p></Panel>}

      <Panel title="Marketing Overview">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          {[
            ["Accounts registered", summary.totalAccounts ?? 0],
            ["Connected accounts", summary.connectedAccounts ?? 0],
            ["Total followers (manual)", summary.totalFollowers ?? 0],
            ["Published posts", summary.draftsByStatus?.published ?? 0],
            ["Drafts waiting", summary.draftsByStatus?.draft ?? 0],
            ["Approved", summary.draftsByStatus?.approved ?? 0],
            ["Scheduled", summary.draftsByStatus?.scheduled ?? 0],
            ["Engagement (manual)", summary.totalEngagement ?? 0],
          ].map(([label, value]) => (
            <div key={label as string} className="rounded-xl bg-dark-surface-container-high p-gutter-md">
              <span className="font-label text-label-sm text-dark-on-surface-variant block">{label}</span>
              <span className="font-headline text-headline-md tabular-nums">{fmtNum(Number(value))}</span>
            </div>
          ))}
        </div>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Analytics are honest zeros until you enter real numbers below or connect official
          platform APIs. Nothing auto-posts yet: approve a draft, post it manually on the
          platform, then mark it published here.
        </p>
        <div className="flex flex-wrap items-center gap-gutter-md">
          <StatusPill status={d.emergencyStop ? "paused" : "active"} />
          <span className="font-label text-label-md">
            Emergency stop is {d.emergencyStop ? "ON — scheduling/publishing halted" : "OFF"}
          </span>
          <button
            className={d.emergencyStop ? primaryBtnCls : ghostBtnCls}
            disabled={busy}
            onClick={() => act(
              () => sendJson("/api/admin/marketing/settings", "PATCH", { emergencyStop: !d.emergencyStop }),
              d.emergencyStop ? "Emergency stop turned OFF." : "Emergency stop ON. Scheduling/publishing halted.",
            )}
          >
            {d.emergencyStop ? "Resume marketing" : "Emergency stop"}
          </button>
        </div>
      </Panel>

      <Panel title="Social Accounts">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Platform</label>
            <select className={inputCls} value={platform} onChange={(e) => setPlatform(e.target.value)}>
              {MARKETING_PLATFORMS.map((p) => (
                <option key={p} value={p}>{PLATFORM_LABELS[p]}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Username</label>
            <input className={inputCls} placeholder="e.g. OfficialAimeBot" value={username}
              onChange={(e) => setUsername(e.target.value)} />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Display name</label>
            <input className={inputCls} placeholder="e.g. AIME Announcements" value={displayName}
              onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>URL</label>
            <input className={inputCls} placeholder="https://t.me/…" value={url}
              onChange={(e) => setUrl(e.target.value)} />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Status</label>
            <select className={inputCls} value={accountStatus} onChange={(e) => setAccountStatus(e.target.value)}>
              {ACCOUNT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div>
          <button className={primaryBtnCls} disabled={busy || !username.trim()} onClick={async () => {
            const json = await act(() => postJson("/api/admin/marketing/accounts", {
              platform, username: username.trim(),
              displayName: displayName.trim() || undefined,
              url: url.trim() || undefined, status: accountStatus,
            }), "Account registered.");
            if (json.ok) { setUsername(""); setDisplayName(""); setUrl(""); }
          }}>Register account</button>
        </div>
        {accounts.length === 0
          ? <p className="font-body text-body-md text-dark-on-surface-variant">
              No accounts registered yet. Add each official channel/group/profile as you create it.
            </p>
          : accounts.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-gutter-sm border-t border-dark-outline-variant pt-gutter-sm">
              <span className="font-label text-label-md">
                {PLATFORM_LABELS[a.platform as keyof typeof PLATFORM_LABELS] ?? a.platform}
              </span>
              <span className="font-mono text-body-md">@{a.username}</span>
              {a.display_name && <span className="font-body text-body-md text-dark-on-surface-variant">{a.display_name}</span>}
              <StatusPill status={a.status} />
              <span className="font-label text-label-sm text-dark-on-surface-variant tabular-nums">
                {fmtNum(Number(a.followers_count ?? 0))} followers
              </span>
              {a.url && (
                <a className="underline text-brand-lime font-label text-label-md" href={a.url}
                  target="_blank" rel="noreferrer">Open</a>
              )}
              <span className="flex gap-gutter-sm ml-auto">
                <select className={inputCls} value={a.status} aria-label="Account status"
                  onChange={(e) => act(
                    () => sendJson("/api/admin/marketing/accounts", "PATCH", { id: a.id, status: e.target.value }),
                    "Account status updated.",
                  )}>
                  {ACCOUNT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <button className={ghostBtnCls} disabled={busy} onClick={() => act(
                  () => sendJson(`/api/admin/marketing/accounts?id=${a.id}`, "DELETE"),
                  "Account removed from registry.",
                )}>Remove</button>
              </span>
            </div>
          ))}
      </Panel>

      <Panel title="Content Generator">
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Original template posts for Telegram, X and Instagram with hashtags.
          Copy never promises guaranteed earnings; points are always distinguished from tokens.
        </p>
        <div className="grid md:grid-cols-2 gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Platform</label>
            <select className={inputCls} value={genPlatform} onChange={(e) => setGenPlatform(e.target.value)}>
              {MARKETING_PLATFORMS.map((p) => (
                <option key={p} value={p}>{PLATFORM_LABELS[p]}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Topic</label>
            <select className={inputCls} value={genTopic} onChange={(e) => setGenTopic(e.target.value)}>
              {CONTENT_TOPICS.map((t) => (
                <option key={t} value={t}>{t.replaceAll("_", " ")}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <button className={primaryBtnCls} disabled={busy} onClick={() => act(
            () => postJson("/api/admin/marketing/drafts", {
              platform: genPlatform, topic: genTopic, generate: true,
            }),
            "Draft generated. Review and approve it below.",
          )}>Generate draft</button>
        </div>
      </Panel>

      <Panel title="Content Drafts & Approval">
        {drafts.length === 0
          ? <p className="font-body text-body-md text-dark-on-surface-variant">
              No drafts yet. Generate one above.
            </p>
          : drafts.map((draft) => (
            <div key={draft.id} className="flex flex-col gap-gutter-sm border-t border-dark-outline-variant pt-gutter-md">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="font-headline text-title-md">{draft.title}</span>
                <StatusPill status={draft.status} />
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  {PLATFORM_LABELS[draft.platform as keyof typeof PLATFORM_LABELS] ?? draft.platform}
                  {" · "}{String(draft.topic).replaceAll("_", " ")}
                  {draft.scheduled_for && ` · scheduled ${new Date(draft.scheduled_for).toLocaleString()}`}
                  {draft.published_at && ` · published ${new Date(draft.published_at).toLocaleString()}`}
                </span>
              </div>
              <pre className="whitespace-pre-wrap font-body text-body-md text-dark-on-surface-variant">{draft.body}</pre>
              {(draft.hashtags ?? []).length > 0 && (
                <span className="font-label text-label-sm text-brand-lime">{draft.hashtags.join(" ")}</span>
              )}
              {draft.published_url && (
                <a className="underline text-brand-lime font-label text-label-md" href={draft.published_url}
                  target="_blank" rel="noreferrer">Published post</a>
              )}
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button className={ghostBtnCls} disabled={busy}
                  onClick={() => navigator.clipboard?.writeText(draft.body).then(() => setMsg("Copied. Paste it on the platform, then mark published."))}>
                  Copy text
                </button>
                {draft.status === "draft" && (
                  <button className={primaryBtnCls} disabled={busy}
                    onClick={() => patchDraft(draft.id, { status: "approved" }, "Draft approved.")}>
                    Approve
                  </button>
                )}
                {(draft.status === "approved" || draft.status === "scheduled") && (
                  <>
                    <input type="datetime-local" className={inputCls} aria-label="Schedule date and time"
                      value={scheduleAt[draft.id] ?? ""}
                      onChange={(e) => setScheduleAt({ ...scheduleAt, [draft.id]: e.target.value })} />
                    <button className={ghostBtnCls}
                      disabled={busy || d.emergencyStop || !scheduleAt[draft.id]}
                      onClick={() => patchDraft(draft.id, {
                        status: "scheduled",
                        scheduledFor: new Date(scheduleAt[draft.id]).toISOString(),
                      }, "Draft scheduled.")}>
                      Schedule
                    </button>
                    <input className={inputCls} placeholder="Published post URL (optional)"
                      value={publishedUrl[draft.id] ?? ""}
                      onChange={(e) => setPublishedUrl({ ...publishedUrl, [draft.id]: e.target.value })} />
                    <button className={primaryBtnCls} disabled={busy || d.emergencyStop}
                      onClick={() => patchDraft(draft.id, {
                        status: "published",
                        ...(publishedUrl[draft.id]?.trim()
                          ? { publishedUrl: publishedUrl[draft.id].trim() } : {}),
                      }, "Marked published.")}>
                      Mark published
                    </button>
                  </>
                )}
                {draft.status !== "archived" && draft.status !== "published" && (
                  <button className={ghostBtnCls} disabled={busy}
                    onClick={() => patchDraft(draft.id, { status: "archived" }, "Draft archived.")}>
                    Archive
                  </button>
                )}
                <button className={ghostBtnCls} disabled={busy} onClick={() => act(
                  () => sendJson(`/api/admin/marketing/drafts?id=${draft.id}`, "DELETE"),
                  "Draft deleted.",
                )}>Delete</button>
              </div>
            </div>
          ))}
      </Panel>

      <Panel title="Content Calendar">
        {schedule.length === 0
          ? <p className="font-body text-body-md text-dark-on-surface-variant">
              Nothing scheduled. Approve a draft, then schedule it with a date and time.
            </p>
          : schedule.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-gutter-sm border-t border-dark-outline-variant pt-gutter-sm">
              <span className="font-label text-label-md tabular-nums">
                {new Date(s.scheduled_for).toLocaleString()}
              </span>
              <span className="font-body text-body-md">{draftTitle(s.draft_id)}</span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">
                {PLATFORM_LABELS[s.platform as keyof typeof PLATFORM_LABELS] ?? s.platform}
              </span>
              <StatusPill status={s.status === "done" ? "published" : s.status === "cancelled" ? "archived" : "scheduled"} />
              {s.status === "pending" && (
                <button className={ghostBtnCls} disabled={busy} onClick={() => act(
                  () => sendJson("/api/admin/marketing/schedule", "PATCH", { id: s.id, status: "cancelled" }),
                  "Schedule entry cancelled.",
                )}>Cancel</button>
              )}
            </div>
          ))}
      </Panel>

      <Panel title="Manual Metrics">
        <p className="font-body text-body-md text-dark-on-surface-variant">
          Enter real follower/engagement numbers you can see on each platform.
          They stay labelled manual until official APIs are connected — never invent numbers.
        </p>
        <div className="grid md:grid-cols-3 gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Account</label>
            <select className={inputCls} value={metricAccount} onChange={(e) => setMetricAccount(e.target.value)}>
              <option value="">Select account…</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {PLATFORM_LABELS[a.platform as keyof typeof PLATFORM_LABELS] ?? a.platform} @{a.username}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Followers today</label>
            <input type="number" min={0} className={`${inputCls} tabular-nums`} value={metricFollowers}
              onChange={(e) => setMetricFollowers(Number(e.target.value))} />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Engagement today</label>
            <input type="number" min={0} className={`${inputCls} tabular-nums`} value={metricEngagement}
              onChange={(e) => setMetricEngagement(Number(e.target.value))} />
          </div>
        </div>
        <div>
          <button className={primaryBtnCls} disabled={busy || !metricAccount} onClick={() => act(
            () => postJson("/api/admin/marketing/metrics", {
              accountId: metricAccount, followers: metricFollowers, engagement: metricEngagement,
            }),
            "Metrics saved (manual).",
          )}>Save metrics</button>
        </div>
      </Panel>
    </div>
  );
}
