import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, handleAuthError, audit } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { socialAccountSchema, socialAccountPatchSchema } from "@/lib/marketing";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    const db = requireDb();
    const { data, error } = await db.from("social_accounts").select("*").order("platform").order("username");
    if (error) throw error;
    return NextResponse.json({ ok: true, accounts: data ?? [] });
  } catch (e) { return handleAuthError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const body = socialAccountSchema.parse(await req.json());
    const { data, error } = await db.from("social_accounts").insert({
      platform: body.platform,
      username: body.username.replace(/^@/, ""),
      display_name: body.displayName ?? null,
      url: body.url ?? null,
      status: body.status,
      followers_count: body.followersCount,
      notes: body.notes ?? null,
      created_by: admin.userId,
    }).select("*").single();
    if (error) {
      if (String(error.code) === "23505")
        return NextResponse.json({ ok: false, code: "duplicate", message: "That platform + username is already registered." }, { status: 409 });
      throw error;
    }
    await audit(admin.userId, "marketing.account.create", "social_accounts", data.id, { platform: body.platform, username: body.username });
    return NextResponse.json({ ok: true, account: data });
  } catch (e) { return handleAuthError(e); }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const body = socialAccountPatchSchema.parse(await req.json());
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.platform !== undefined) patch.platform = body.platform;
    if (body.username !== undefined) patch.username = body.username.replace(/^@/, "");
    if (body.displayName !== undefined) patch.display_name = body.displayName;
    if (body.url !== undefined) patch.url = body.url;
    if (body.status !== undefined) patch.status = body.status;
    if (body.followersCount !== undefined) patch.followers_count = body.followersCount;
    if (body.notes !== undefined) patch.notes = body.notes;
    const { data, error } = await db.from("social_accounts").update(patch).eq("id", body.id).select("*").single();
    if (error) throw error;
    await audit(admin.userId, "marketing.account.update", "social_accounts", body.id, patch);
    return NextResponse.json({ ok: true, account: data });
  } catch (e) { return handleAuthError(e); }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const db = requireDb();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ ok: false, code: "missing_id" }, { status: 400 });
    const { error } = await db.from("social_accounts").delete().eq("id", id);
    if (error) throw error;
    await audit(admin.userId, "marketing.account.delete", "social_accounts", id, {});
    return NextResponse.json({ ok: true });
  } catch (e) { return handleAuthError(e); }
}
