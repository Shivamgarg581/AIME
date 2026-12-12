import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";

async function pollPayload(db: any, userId: string) {
  const { data: poll } = await db.from("community_polls").select("*")
    .eq("is_active", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!poll) return null;
  const options: string[] = Array.isArray(poll.options) ? poll.options : [];
  const { data: votes } = await db.from("community_poll_votes")
    .select("user_id,option_index").eq("poll_id", poll.id).limit(10000);
  const counts = options.map(() => 0);
  let myVote: number | null = null;
  for (const v of votes ?? []) {
    if (v.option_index >= 0 && v.option_index < counts.length) counts[v.option_index] += 1;
    if (v.user_id === userId) myVote = v.option_index;
  }
  return { id: poll.id, question: poll.question, options, counts,
    totalVotes: counts.reduce((a, b) => a + b, 0), myVote };
}

export async function GET() {
  try {
    const s = requireSession(); const db = requireDb();
    const [{ data: announcements }, poll] = await Promise.all([
      db.from("announcements").select("id,title,body,is_pinned,published_at,created_at")
        .eq("status", "published").order("is_pinned", { ascending: false })
        .order("published_at", { ascending: false }).limit(20),
      pollPayload(db, s.userId),
    ]);
    return NextResponse.json({ ok: true, announcements: announcements ?? [], poll });
  } catch (e) { return handleAuthError(e); }
}

/** Cast or change your vote on the active poll. One vote per user. */
export async function POST(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const body = z.object({ pollId: z.string().uuid(), optionIndex: z.number().int().min(0).max(5) })
      .parse(await req.json());
    const { data: poll } = await db.from("community_polls").select("*")
      .eq("id", body.pollId).eq("is_active", true).maybeSingle();
    if (!poll) return jsonError(404, "poll_not_found", "This poll is no longer active");
    const options: string[] = Array.isArray(poll.options) ? poll.options : [];
    if (body.optionIndex >= options.length) return jsonError(400, "invalid_option", "Invalid poll option");
    const { error } = await db.from("community_poll_votes").upsert(
      { poll_id: poll.id, user_id: s.userId, option_index: body.optionIndex },
      { onConflict: "poll_id,user_id" });
    if (error) throw error;
    return NextResponse.json({ ok: true, poll: await pollPayload(db, s.userId) });
  } catch (e) { return handleAuthError(e); }
}
