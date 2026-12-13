import { supabaseAdmin } from "./supabase-server";
import { DEFAULT_ALLOCATION_BPS } from "./money";

/** Real public numbers for the website. No DB configured -> policy defaults
 *  and honest zero/not-yet states; never invented community statistics. */
export async function getPublicData() {
  const fallback = {
    allocationBps: { ...DEFAULT_ALLOCATION_BPS } as Record<string, number>,
    seasonName: null as string | null,
    seasonStatus: null as string | null,
    reserveMinor: 0,
    configured: false,
  };
  const db = supabaseAdmin();
  if (!db) return fallback;
  try {
    const [{ data: settings }, { data: seasons }, { data: reserves }] = await Promise.all([
      db.from("settings").select("value").eq("key", "allocation_bps").maybeSingle(),
      db.from("seasons").select("name,status").order("created_at", { ascending: false }).limit(5),
      db.from("reward_reserves").select("balance_minor,currency").eq("currency", "USD").maybeSingle(),
    ]);
    const season = (seasons ?? []).find((s: any) => s.status === "active") ?? (seasons ?? [])[0];
    return {
      allocationBps: (settings?.value ?? fallback.allocationBps) as Record<string, number>,
      seasonName: season?.name ?? null,
      seasonStatus: season?.status ?? null,
      reserveMinor: Number(reserves?.balance_minor ?? 0),
      configured: true,
    };
  } catch {
    return fallback;
  }
}
export const BOT_URL = "https://t.me/OfficialAimeBot";
export const CHANNEL_URL = "https://t.me/aime_announcements";
export const GROUP_URL = "https://t.me/aimecommunity";
export const AIME_MINT_ADDRESS = "HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9";
