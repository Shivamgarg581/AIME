"use client";
import { useState } from "react";
import { Card, Loading, SetupNotice, useApi, postJson } from "@/components/ui";
export default function AdminAnnouncements() {
  const api = useApi<any>("/api/admin/announcements"); const [title, setTitle] = useState(""); const [body, setBody] = useState(""); const [msg, setMsg] = useState("");
  if (api.loading) return <Loading />;
  if (api.error) return <SetupNotice message={api.error} />;
  return <>{msg && <Card><p className="text-sm text-aime-emerald">{msg}</p></Card>}
    <Card><h3 className="font-bold">New announcement</h3>
      <input className="glass mt-2 w-full rounded-xl px-3 py-2" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="glass mt-2 w-full rounded-xl px-3 py-2" placeholder="Body" value={body} onChange={(e) => setBody(e.target.value)} />
      <button className="grad-btn mt-2 rounded-xl px-4 py-2 font-semibold" onClick={async () => { const { json } = await postJson("/api/admin/announcements", { title, body }); setMsg(json.ok ? "Published." : json.message ?? "Failed"); api.reload(); }}>Publish</button></Card>
    {api.data.announcements.map((a: any) => <Card key={a.id}><p className="font-bold">{a.title}</p><p className="text-sm text-white/65">{a.body}</p></Card>)}</>;
}
