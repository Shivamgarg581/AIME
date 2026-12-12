"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useApi, postJson } from "@/components/ui";
import { StatusPill, EmptyRow, fmtUsd, fmtNum, sendJson } from "@/components/admin-ui";

const inputCls =
  "rounded-lg bg-dark-surface-container-low border border-dark-outline-variant px-gutter-md py-gutter-sm text-dark-on-surface w-full";
const labelCls = "font-label text-label-md";

/** Designer: aime_advertiser_developer_portal.html — layout/classes verbatim.
 *  Mock campaigns/key/URLs replaced with real API data; form fields for
 *  contact/company/description/URL added in the same style so submissions
 *  are reviewable. Developer tab shows this codebase's real endpoints. */
export default function AdvertiserPortal() {
  const [tab, setTab] = useState<"adv" | "dev">("adv");
  const campaigns = useApi<any>("/api/advertiser/campaigns");
  const keys = useApi<any>("/api/developer/keys");
  const webhooks = useApi<any>("/api/developer/webhooks");

  const [name, setName] = useState("");
  const [budget, setBudget] = useState(2500);
  const [points, setPoints] = useState(1500);
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [campMsg, setCampMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [rawKey, setRawKey] = useState("");
  const [keyMsg, setKeyMsg] = useState("");
  const [hookUrl, setHookUrl] = useState("");
  const [hookSecret, setHookSecret] = useState("");
  const [hookMsg, setHookMsg] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);

  async function submitCampaign() {
    setBusy(true); setCampMsg("");
    const { json } = await postJson("/api/advertiser/campaigns", {
      name, contactEmail: email, companyName: company || undefined,
      description: description || undefined, destinationUrl: url || undefined,
      budgetUsd: budget, pointsReward: points,
    });
    setBusy(false);
    setCampMsg(json.ok
      ? "Campaign queued for compliance verification. It goes live only after owner approval."
      : json.message ?? "Submission failed. Check the form and try again.");
    if (json.ok) campaigns.reload();
  }
  async function createKey() {
    const { json } = await postJson("/api/developer/keys", { name: "Portal key" });
    if (json.ok) { setRawKey(json.rawKey); setKeyMsg(json.note); keys.reload(); }
    else setKeyMsg(json.message ?? "Sign in with Telegram in the Mini App first, then create a key.");
  }
  async function revokeKey(id: string) {
    const { json } = await sendJson(`/api/developer/keys?id=${id}`, "DELETE");
    setKeyMsg(json.ok ? "Key revoked." : json.message ?? "Revoke failed");
    keys.reload();
  }
  async function addWebhook() {
    const { json } = await postJson("/api/developer/webhooks", { url: hookUrl });
    if (json.ok) { setHookSecret(json.signingSecret); setHookMsg(json.note); setHookUrl(""); webhooks.reload(); }
    else setHookMsg(json.message ?? "Could not register webhook.");
  }
  async function testWebhook(id: string) {
    const { json } = await sendJson("/api/developer/webhooks", "PATCH", { id, action: "test" });
    setHookMsg(json.message ?? "Test sent.");
    webhooks.reload();
  }

  const tabCls = (active: boolean) =>
    `portal-tab px-gutter-lg py-gutter-xs rounded-full ${active ? "bg-dark-primary text-dark-on-primary" : "text-dark-on-surface-variant"}`;

  return (
    <div className="min-h-screen max-w-6xl mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-xl">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-lg">
        <div>
          <span className="font-label text-label-sm text-brand-lime">B2B PARTNER ECOSYSTEM</span>
          <h1 className="font-headline text-headline-lg">AIME Advertiser &amp; Developer Portal</h1>
          <Link href="/" className="font-label text-label-md text-dark-primary">← AIME Public Website</Link>
        </div>
        <div className="flex items-center gap-gutter-sm p-1 rounded-full bg-dark-surface-container border border-dark-outline-variant">
          <button type="button" onClick={() => setTab("adv")} className={tabCls(tab === "adv")}>
            <span className="font-label text-label-md">Advertiser Console</span>
          </button>
          <button type="button" onClick={() => setTab("dev")} className={tabCls(tab === "dev")}>
            <span className="font-label text-label-md">Developer API</span>
          </button>
        </div>
      </header>

      {tab === "adv" && (
        <main id="portal-adv" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <section className="lg:col-span-5 rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg">Create Sponsored Campaign</h2>
            <div className="flex flex-col gap-gutter-sm">
              <label htmlFor="camp-name" className={labelCls}>Campaign Name</label>
              <input id="camp-name" type="text" placeholder="e.g. Solana Wallet Onboarding Quest"
                className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <label htmlFor="camp-budget" className={labelCls}>Budget (USD)</label>
                <input id="camp-budget" type="number" min={0} className={`${inputCls} tabular-nums`}
                  value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <label htmlFor="camp-pts" className={labelCls}>User Reward (PTS)</label>
                <input id="camp-pts" type="number" min={1} max={10000} className={`${inputCls} tabular-nums`}
                  value={points} onChange={(e) => setPoints(Number(e.target.value))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <label htmlFor="camp-email" className={labelCls}>Contact Email</label>
                <input id="camp-email" type="email" placeholder="you@company.com"
                  className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <label htmlFor="camp-company" className={labelCls}>Company</label>
                <input id="camp-company" type="text" placeholder="Company name"
                  className={inputCls} value={company} onChange={(e) => setCompany(e.target.value)} />
              </div>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <label htmlFor="camp-desc" className={labelCls}>Task Description</label>
              <textarea id="camp-desc" rows={3} placeholder="What users must do to earn the reward"
                className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <label htmlFor="camp-url" className={labelCls}>Destination URL (optional)</label>
              <input id="camp-url" type="url" placeholder="https://your-product.example/quest"
                className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} />
            </div>
            <button type="button" onClick={submitCampaign}
              disabled={busy || name.trim().length < 3 || !email.includes("@")}
              className="mt-2 py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container disabled:opacity-50">
              <span className="font-label text-label-lg">{busy ? "Submitting…" : "Submit Campaign for Review"}</span>
            </button>
            {campMsg && <p className="font-label text-label-md text-success">{campMsg}</p>}
            <p className="font-label text-label-sm text-dark-on-surface-variant">
              Only provider-permitted incentivized placements are used. No artificial impressions, clicks or installs.
              Billing is settled with the owner after approval — no payment is taken here.
            </p>
          </section>

          <section className="lg:col-span-7 rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg">Active Campaigns &amp; Verified Completions</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-dark-outline-variant text-dark-on-surface-variant">
                    <th className="py-2 font-label text-label-md">Campaign</th>
                    <th className="py-2 font-label text-label-md">Verified</th>
                    <th className="py-2 font-label text-label-md">Spend</th>
                    <th className="py-2 font-label text-label-md">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-outline-variant">
                  {campaigns.loading &&
                    <EmptyRow colSpan={4} text="Loading campaigns…" />}
                  {!campaigns.loading && (campaigns.data?.campaigns ?? []).length === 0 &&
                    <EmptyRow colSpan={4} text={campaigns.error
                      ? `Campaigns unavailable: ${campaigns.error}`
                      : "No live campaigns yet. Approved campaigns appear here with real verified completions only."} />}
                  {(campaigns.data?.campaigns ?? []).map((c: any) => (
                    <tr key={c.id}>
                      <td className="py-3 font-title text-title-md">{c.name}
                        {c.company_name && <span className="block font-label text-label-sm text-dark-on-surface-variant">{c.company_name} · budget {fmtUsd(c.budget_minor)}</span>}
                      </td>
                      <td className="py-3 font-body text-body-md tabular-nums">{fmtNum(c.verified_completions)}</td>
                      <td className="py-3 font-body text-body-md tabular-nums">{fmtUsd(c.spend_minor)}</td>
                      <td className="py-3"><StatusPill status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      )}

      {tab === "dev" && (
        <main id="portal-dev" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <section className="lg:col-span-6 rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg">API Keys &amp; Webhooks</h2>
            {keys.error && (
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Sign in with Telegram in the <Link href="/app" className="text-dark-primary">Mini App</Link> first,
                then return here to create API keys and webhooks. ({keys.error})
              </p>
            )}
            {(keys.data?.keys ?? []).length === 0 && !keys.error && !keys.loading && (
              <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div>
                  <span className="font-label text-label-sm text-dark-on-surface-variant block">API Key</span>
                  <span className="font-mono text-mono-sm">No key created yet</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-warning/15 text-warning font-label text-label-sm">None</span>
              </div>
            )}
            {(keys.data?.keys ?? []).map((k: any) => (
              <div key={k.id} className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div>
                  <span className="font-label text-label-sm text-dark-on-surface-variant block">{k.name}</span>
                  <span className="font-mono text-mono-sm">{k.key_prefix}…</span>
                </div>
                <span className="flex items-center gap-gutter-sm">
                  <StatusPill status={k.status} />
                  {k.status === "active" && (
                    <button type="button" onClick={() => revokeKey(k.id)}
                      className="px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-md">
                      Revoke
                    </button>
                  )}
                </span>
              </div>
            ))}
            {rawKey && (
              <div className="rounded-xl bg-dark-surface-container-low border border-brand-lime p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm text-brand-lime">New key — copy it now, shown once</span>
                <span className="font-mono text-mono-sm break-all">{rawKey}</span>
              </div>
            )}
            <button type="button" onClick={createKey}
              className="py-gutter-md rounded-full bg-dark-secondary-container text-dark-on-secondary-container">
              <span className="font-label text-label-lg">Create API Key</span>
            </button>
            {keyMsg && <p className="font-label text-label-md text-success">{keyMsg}</p>}

            <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
              <span className="font-label text-label-sm text-dark-on-surface-variant">Task Verification Webhook</span>
              {(webhooks.data?.webhooks ?? []).length === 0 &&
                <span className="font-mono text-mono-sm">No webhook registered yet</span>}
              {(webhooks.data?.webhooks ?? []).map((w: any) => (
                <span key={w.id} className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-mono text-mono-sm break-all">POST {w.url}</span>
                  <span className="flex items-center gap-gutter-sm">
                    <StatusPill status={w.status} />
                    <button type="button" onClick={() => testWebhook(w.id)}
                      className="px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-md">
                      Send Test
                    </button>
                  </span>
                </span>
              ))}
              <span className="flex gap-gutter-sm">
                <input type="url" placeholder="https://your-server.example/aime/verify"
                  className={inputCls} value={hookUrl} onChange={(e) => setHookUrl(e.target.value)} />
                <button type="button" onClick={addWebhook} disabled={!hookUrl.startsWith("https://")}
                  className="px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary-container text-dark-on-secondary-container font-label text-label-md disabled:opacity-50 shrink-0">
                  Register
                </button>
              </span>
              {hookSecret && (
                <span className="font-mono text-mono-sm break-all text-brand-lime">
                  Signing secret (shown once): {hookSecret}
                </span>
              )}
              {hookMsg && <span className="font-label text-label-md text-success">{hookMsg}</span>}
            </div>
          </section>

          <section className="lg:col-span-6 rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg">SDK Quickstart</h2>
            <pre className="rounded-xl bg-dark-surface-container-lowest border border-dark-outline-variant p-gutter-md font-mono text-mono-sm text-brand-lime overflow-x-auto">{`curl ${origin || "https://your-aime-host"}/api/developer/ping \\
  -H "Authorization: Bearer <your API key>"`}</pre>
            <div className="flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md">Live endpoints in this codebase</span>
              {[
                ["GET", "/api/developer/ping", "API-key check (Bearer key)"],
                ["GET", "/api/health", "Integration health (public)"],
                ["GET", "/api/advertiser/campaigns", "Active campaigns + verified completions"],
                ["POST", "/api/advertiser/campaigns", "Submit a campaign for review"],
                ["GET / POST", "/api/tasks", "Mini App tasks (Telegram session)"],
                ["POST", "/api/ads/postback/[provider]", "Provider-signed ad postbacks"],
                ["GET", "/api/leaderboard", "Community leaderboard"],
              ].map(([method, path, desc]) => (
                <div key={path} className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-1">
                  <span className="font-mono text-mono-sm">{method} {path}</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">{desc}</span>
                </div>
              ))}
              <p className="font-label text-label-sm text-dark-on-surface-variant">
                Task completion itself is verified inside the Mini App / provider postbacks —
                there is no public “verify any user” endpoint, by design (anti-fraud).
              </p>
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
