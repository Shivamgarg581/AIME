import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleAuthError, jsonError } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { requireDb } from "@/lib/supabase-server";
import { checkRateLimit } from "@/lib/rate-limit";
export const dynamic = "force-dynamic";

/** Public list: ACTIVE campaigns only, with real verified completion counts. */
export async function GET() {
  try {
    const db = requireDb();
    const { data: campaigns, error } = await db.from("advertiser_campaigns")
      .select("id,name,company_name,budget_minor,spend_minor,currency,points_reward,completions_cap,status,task_id,created_at")
      .eq("status", "active").order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    const rows = campaigns ?? [];
    const taskIds = rows.map((c: any) => c.task_id).filter(Boolean);
    const completions = new Map<string, number>();
    if (taskIds.length) {
      const { data: done } = await db.from("task_completions").select("task_id").in("task_id", taskIds);
      for (const d of done ?? []) completions.set(d.task_id, (completions.get(d.task_id) ?? 0) + 1);
    }
    return NextResponse.json({ ok: true, campaigns: rows.map((c: any) => ({
      ...c, verified_completions: c.task_id ? completions.get(c.task_id) ?? 0 : 0 })) });
  } catch (e) { return handleAuthError(e); }
}

const submitSchema = z.object({
  name: z.string().trim().min(3).max(120),
  contactEmail: z.string().trim().email().max(200),
  companyName: z.string().trim().max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  destinationUrl: z.string().trim().url().max(2048).optional(),
  budgetUsd: z.number().min(0).max(10_000_000),
  pointsReward: z.number().int().min(1).max(10000),
  completionsCap: z.number().int().min(1).max(1000000).optional(),
  website: z.string().max(0).optional(), // honeypot: humans leave it empty
});

/** Public submission -> pending_review. No task/points exist until admin approval. */
export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!checkRateLimit(`campaign-submit:${ip}`, 5, 60 * 60 * 1000).allowed)
      return jsonError(429, "rate_limited", "Too many campaign submissions. Try again later.");
    const body = submitSchema.parse(await req.json());
    const db = requireDb();
    const session = getSession();
    const { data, error } = await db.from("advertiser_campaigns").insert({
      owner_user_id: session?.userId ?? null,
      contact_email: body.contactEmail,
      company_name: body.companyName ?? null,
      name: body.name,
      description: body.description ?? null,
      destination_url: body.destinationUrl ?? null,
      budget_minor: Math.round(body.budgetUsd * 100),
      currency: "USD",
      points_reward: body.pointsReward,
      completions_cap: body.completionsCap ?? null,
      status: "pending_review",
    }).select("id,name,status,created_at").single();
    if (error) throw error;
    return NextResponse.json({ ok: true, campaign: data,
      message: "Campaign queued for compliance verification. It goes live only after owner approval." });
  } catch (e) { return handleAuthError(e); }
}
