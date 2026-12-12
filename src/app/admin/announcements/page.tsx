"use client";
import { useState } from "react";
import { Loading, SetupNotice, useApi, postJson } from "@/components/ui";
import { Panel, StatusPill, inputCls, labelCls, primaryBtnCls, ghostBtnCls, sendJson } from "@/components/admin-ui";

/** Announcements restyled to designer admin; publish/archive/pin wired. */
export default function AdminAnnouncements() {
  const api = useApi<any>("/api/admin/announcements");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");
  const [pinned, setPinned] = useState(false);
  const [msg, setMsg] = useState("");

  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;

  async function update(id: string, patch: Record<string, unknown>, done: string) {
    const { json } = await sendJson("/api/admin/announcements", "PATCH", { id, ...patch });
    setMsg(json.ok ? done : json.message ?? "Update failed");
    api.reload();
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {msg && <Panel><p className="font-label text-label-md text-success">{msg}</p></Panel>}
      <Panel title="New Announcement">
        <div className="flex flex-col gap-gutter-sm">
          <label className={labelCls}>Title</label>
          <input className={inputCls} placeholder="Title" value={title}
            onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="flex flex-col gap-gutter-sm">
          <label className={labelCls}>Body</label>
          <textarea className={inputCls} placeholder="Body" rows={4} value={body}
            onChange={(e) => setBody(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <label className={labelCls}>Audience</label>
            <select className={inputCls} value={audience} onChange={(e) => setAudience(e.target.value)}>
              {["all", "new-users", "active-users", "admins"].map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-gutter-sm font-label text-label-md mt-gutter-lg">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
            Pin announcement
          </label>
        </div>
        <div>
          <button className={primaryBtnCls} disabled={title.trim().length < 3 || !body.trim()} onClick={async () => {
            const { json } = await postJson("/api/admin/announcements", { title, body, audience, pinned });
            setMsg(json.ok ? "Published." : json.message ?? "Failed");
            if (json.ok) { setTitle(""); setBody(""); setPinned(false); }
            api.reload();
          }}>Publish</button>
        </div>
      </Panel>

      {(api.data.announcements ?? []).length === 0 &&
        <Panel><p className="font-body text-body-md text-dark-on-surface-variant">No announcements yet.</p></Panel>}
      {(api.data.announcements ?? []).map((a: any) => (
        <Panel key={a.id} title={a.title}>
          <p className="font-body text-body-md text-dark-on-surface-variant">{a.body}</p>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <StatusPill status={a.status} />
            {a.is_pinned && <span className="px-2 py-0.5 rounded-full bg-warning/15 text-warning font-label text-label-sm">pinned</span>}
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              {a.audience ?? "all"} · {new Date(a.created_at).toLocaleString()}
            </span>
            <span className="flex gap-gutter-sm ml-auto">
              <button className={ghostBtnCls}
                onClick={() => update(a.id, { status: a.status, isPinned: !a.is_pinned }, a.is_pinned ? "Unpinned." : "Pinned.")}>
                {a.is_pinned ? "Unpin" : "Pin"}
              </button>
              {a.status === "published"
                ? <button className={ghostBtnCls} onClick={() => update(a.id, { status: "archived" }, "Archived.")}>Archive</button>
                : <button className={primaryBtnCls} onClick={() => update(a.id, { status: "published" }, "Published.")}>Publish</button>}
            </span>
          </div>
        </Panel>
      ))}
    </div>
  );
}
