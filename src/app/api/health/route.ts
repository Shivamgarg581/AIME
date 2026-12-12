import { NextResponse } from "next/server";
import { integrationStatus } from "@/lib/env";
export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json({ ok: true, service: "aime-platform", integrations: integrationStatus(),
    note: "Booleans only — no secrets exposed. false = credential required, feature not faked." });
}
