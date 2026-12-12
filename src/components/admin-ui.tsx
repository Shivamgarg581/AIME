"use client";
/** Shared designer admin primitives (aime_owner_admin_dashboard.html classes). */
export const inputCls =
  "rounded-lg bg-dark-surface-container-low border border-dark-outline-variant px-gutter-md py-gutter-sm text-dark-on-surface w-full";
export const labelCls = "font-label text-label-md";
export const primaryBtnCls =
  "px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary-container text-dark-on-secondary-container font-label text-label-md disabled:opacity-50";
export const ghostBtnCls =
  "px-gutter-lg py-gutter-sm rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-md disabled:opacity-50";

export function Panel({ title, children, className = "" }: {
  title?: string; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`rounded-2xl bg-dark-surface-container border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md ${className}`}>
      {title && <h2 className="font-headline text-title-lg">{title}</h2>}
      {children}
    </section>
  );
}

export function StatusPill({ status }: { status: string }) {
  const good = ["active", "live", "settled", "verified", "approved", "healthy", "published", "connected"];
  const warn = ["pending", "pending_review", "draft", "planned", "reviewing", "paused"];
  const cls = good.includes(status)
    ? "bg-success/15 text-success"
    : warn.includes(status)
      ? "bg-warning/15 text-warning"
      : "bg-dark-error-container text-dark-on-error-container";
  return <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${cls}`}>{status}</span>;
}

export function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return (
    <tr><td colSpan={colSpan} className="py-3 font-body text-body-md text-dark-on-surface-variant">{text}</td></tr>
  );
}

export const fmtUsd = (minor: number) =>
  `$${(Number(minor ?? 0) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtNum = (n: number) => Number(n ?? 0).toLocaleString("en-US");

export async function sendJson(url: string, method: string, body?: unknown) {
  const r = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await r.json().catch(() => ({}));
  return { status: r.status, json: json as Record<string, any> };
}
