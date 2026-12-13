import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { requireSession, handleAuthError, jsonError } from "@/lib/auth";
import { requireDb } from "@/lib/supabase-server";
import { decodeBase58 } from "@/lib/solana";
import { checkRateLimit } from "@/lib/rate-limit";

/** Verify an ed25519 signature over the ownership challenge (Solana signMessage). */
function verifyEd25519(address: string, message: string, signatureB64: string): boolean {
  try {
    const pub = decodeBase58(address);
    if (!pub || pub.length !== 32) return false;
    const spki = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(pub)]);
    const key = crypto.createPublicKey({ key: spki, format: "der", type: "spki" });
    return crypto.verify(null, Buffer.from(message), key, Buffer.from(signatureB64, "base64"));
  } catch { return false; }
}
export async function POST(req: NextRequest) {
  try {
    const s = requireSession(); const db = requireDb();
    if (!checkRateLimit(`wallet-verify:${s.userId}`, 10, 60_000).allowed) return jsonError(429, "rate_limited", "Slow down");
    const body = z.object({ address: z.string(), signatureBase64: z.string().min(40) }).parse(await req.json());
    const { data: wallet } = await db.from("wallet_addresses").select("*").eq("user_id", s.userId).eq("address", body.address).maybeSingle();
    if (!wallet?.verification_challenge) return jsonError(404, "not_found", "Save the wallet first to get a challenge");
    const challenge = wallet.verification_challenge as string;
    if (wallet.challenge_expires_at && new Date(wallet.challenge_expires_at) < new Date()) return jsonError(410, "challenge_expired", "Challenge expired — save the wallet again for a new one");
    if (!verifyEd25519(body.address, challenge, body.signatureBase64))
      return jsonError(401, "bad_signature", "Signature does not prove ownership");
    // Single-use challenge: clear it so the same signature cannot be replayed.
    const { error } = await db.from("wallet_addresses")
      .update({ ownership_verified: true, verified_at: new Date().toISOString(),
        verification_challenge: null, challenge_expires_at: null })
      .eq("id", wallet.id);
    if (error) throw error;
    return NextResponse.json({ ok: true, verified: true, cluster: "mainnet-beta", note: "Ownership verified." });
  } catch (e) { return handleAuthError(e); }
}
