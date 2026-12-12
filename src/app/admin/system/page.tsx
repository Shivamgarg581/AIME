"use client";
import { Loading, useApi } from "@/components/ui";
import { Panel, StatusPill, ghostBtnCls } from "@/components/admin-ui";

/** Designer Panel 5 (Bot & System Health) bound to /api/health. Mock bot
 *  handle/uptime replaced with the real bot + integration booleans. */
export default function AdminSystem() {
  const api = useApi<any>("/api/health");
  if (api.loading) return <Loading />;
  const integrations = api.data?.integrations ?? {};
  const rows: [string, boolean | string][] = [
    ["@OfficialAimeBot Webhook", Boolean(integrations.telegramBot)],
    ["Supabase Database", Boolean(integrations.supabase)],
    ["Session Signing", Boolean(integrations.session)],
    ["Monetag Postbacks", Boolean(integrations.monetag)],
    ["Adsgram Postbacks", Boolean(integrations.adsgram)],
    ["Solana RPC Devnet Preview", String(integrations.solanaCluster ?? "devnet")],
  ];
  return (
    <div className="flex flex-col gap-gutter-lg">
      <Panel title="Telegram Bot & API Health">
        {api.error && <p className="font-body text-body-md text-dark-error">{api.error}</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {rows.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
              <span className="font-title text-title-md">{label}</span>
              {typeof value === "boolean"
                ? <StatusPill status={value ? "connected" : "paused"} />
                : <span className="px-2.5 py-0.5 rounded-full bg-success/15 text-success font-label text-label-sm">{value}</span>}
            </div>
          ))}
        </div>
        <p className="font-label text-label-sm text-dark-on-surface-variant">
          “paused” = credentials required; the feature is disabled honestly, never simulated. See docs/SETUP.md.
          {integrations.devMockAds ? " Dev mock ads are ON (non-production only)." : ""}
        </p>
        <div className="flex flex-wrap gap-gutter-sm">
          <button className={ghostBtnCls} onClick={() => api.reload()}>Refresh Health</button>
          <a className={ghostBtnCls} href="/api/health" target="_blank" rel="noreferrer">Open /api/health</a>
          <a className={ghostBtnCls} href="https://t.me/OfficialAimeBot" target="_blank" rel="noreferrer">Open Telegram Bot</a>
        </div>
      </Panel>
    </div>
  );
}
