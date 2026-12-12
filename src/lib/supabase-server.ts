import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

let admin: SupabaseClient | null = null;
/** Service-role client. SERVER ONLY. Bypasses RLS — every caller must authorize first. */
export function supabaseAdmin(): SupabaseClient | null {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) return null;
  if (!admin) admin = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, { auth: { persistSession: false } });
  return admin;
}
export function requireDb(): SupabaseClient {
  const db = supabaseAdmin();
  if (!db) throw new CredentialRequiredError("supabase");
  return db;
}
export class CredentialRequiredError extends Error {
  constructor(public integration: string) { super(`Integration not configured: ${integration}`); }
}
