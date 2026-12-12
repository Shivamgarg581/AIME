import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { isValidSolanaAddress, buildOwnershipChallenge } from "@/lib/solana";
export async function POST(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    const { address } = z.object({ address: z.string().min(32).max(44) }).parse(await req.json());
    if (!isValidSolanaAddress(address)) return jsonError(400, "invalid_address", "Not a valid Solana address");
    const { data: existing } = await db.from("wallet_addresses").select("*").eq("network", "solana").eq("address", address).maybeSingle();
    if (existing && existing.user_id !== s.userId) return jsonError(409, "address_in_use", "This wallet is already linked to another account");
    const nonce = crypto.randomBytes(16).toString("hex");
    const challenge = buildOwnershipChallenge(address, nonce);
    const row = { user_id: s.userId, network: "solana", address, verification_challenge: challenge,
      challenge_expires_at: new Date(Date.now() + 15 * 60_000).toISOString(), ownership_verified: existing?.ownership_verified ?? false };
    const { data, error } = existing
      ? await db.from("wallet_addresses").update(row).eq("id", existing.id).select("*").single()
      : await db.from("wallet_addresses").insert(row).select("*").single();
    if (error) throw error;
    return NextResponse.json({ ok: true, wallet: data, challenge, note: "Sign this exact message with your wallet, then POST /api/wallet/verify with signatureBase64. Never share seed phrase/private key. Devnet preparation only." });
  } catch (e) { return handleAuthError(e); }
}
