"use client";
import { useState } from "react";
import { Loading, SetupNotice, useApi } from "@/components/ui";
import { Panel, primaryBtnCls } from "@/components/admin-ui";

/** Daily report generator: users, revenue, community — copy-ready markdown. */
export default function AdminReport() {
  const api = useApi<any>("/api/admin/report");
  const [copied, setCopied] = useState(false);
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  const d = api.data;
  return (
    <div className="flex flex-col gap-gutter-lg">
      <Panel title={`Daily Report — ${d.date}`}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md font-body text-body-md tabular-nums">
          <span>Users: <b>{d.users}</b> (+{d.newUsers24h}/24h)</span>
          <span>Points: <b>{Number(d.totalPoints).toLocaleString("en-US")}</b></span>
          <span>Settled revenue: <b>${Number(d.settledUsd).toFixed(2)}</b></span>
          <span>Liquidity: <b>{d.liquidity.earmarkedSol}/{d.liquidity.targetSol} SOL</b></span>
        </div>
        <pre className="whitespace-pre-wrap font-mono text-body-md bg-dark-surface rounded-xl p-gutter-md border border-dark-outline-variant">{d.report}</pre>
        <button className={primaryBtnCls} onClick={async () => {
          await navigator.clipboard.writeText(d.report); setCopied(true);
        }}>{copied ? "Copied ✓" : "Copy report"}</button>
      </Panel>
    </div>
  );
}
