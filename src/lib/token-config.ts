/**
 * Shared AIME Token-2022 configuration (client + server safe: no Node
 * imports). Owner approved Token-2022 with Metadata Pointer + native
 * Token Metadata ONLY on 12 Dec 2026. Broadcast still requires the
 * owner's explicit final approval in the admin dashboard (Phantom
 * signing); supply is not finalized until that approval.
 *
 * The owner address below is a PUBLIC address only (proposed mint /
 * freeze / metadata authority + treasury owner + sponsorship funding
 * address). Never put a private key or recovery phrase anywhere.
 */
export const AIME_TOKEN = {
  name: "AIME",
  symbol: "AIME",
  description:
    "AIME is the community rewards token of the AIME ecosystem: earn AIME Points from tasks, games, ads and referrals, and qualify for future revenue-funded rewards. Points are not cryptocurrency; rewards depend on real settled revenue and published rules. Rewards come from real settled revenue, shared by points.",
  image: "/designer/aime-coin.png",
  externalUrl: "https://aimecrypto.vercel.app",
  metadataUri: "https://aimecrypto.vercel.app/token-metadata.json",
  standard: "Token-2022",
  extensionsEnabled: ["Metadata Pointer", "Native Token Metadata"],
  extensionsDisabled: [
    "Transfer fee",
    "Transfer hook",
    "Permanent delegate",
    "All other extensions",
  ],
  proposedSupply: "1000000000",
  decimals: 9,
  network: "mainnet-beta",
  /** Owner's public Phantom address (authority + treasury + funding). */
  ownerAddress: "6cobVQNAS3hZEEKCYsA2Kv9KfAw6HdsShq8Whix4sDUf",
  /**
   * Exact creation cost, live mainnet RPC estimate 12 Dec 2026
   * (scripts/token/estimate.ts): mint 375B rent + treasury ATA 170B
   * rent + 5 signature fees. No protocol fee (native metadata).
   */
  costLamports: {
    mintRent: 1_295_225,
    ataRent: 767_350,
    fees: 25_000,
    total: 2_087_575, // 0.002087575 SOL
  },
  /** Funding target with buffer: 0.005 SOL. */
  fundingTargetLamports: 5_000_000,
} as const;

export const MAINNET_GENESIS_HASH =
  "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";

/**
 * Funding/owner address: NEXT_PUBLIC_AIME_FUNDING_ADDRESS env overrides
 * the built-in owner public address (e.g. if the owner rotates wallets).
 */
export function aimeFundingAddress(): string {
  const fromEnv = (process.env.NEXT_PUBLIC_AIME_FUNDING_ADDRESS ?? "").trim();
  return fromEnv || AIME_TOKEN.ownerAddress;
}

/** Lamports still needed to reach `target` (0 when already funded). */
export function fundingShortfallLamports(
  balanceLamports: number,
  targetLamports: number = AIME_TOKEN.fundingTargetLamports,
): number {
  return Math.max(0, targetLamports - balanceLamports);
}

/** Raw base units for a whole-token supply; throws on invalid input. */
export function supplyBaseUnits(supply: bigint, decimals: number): bigint {
  if (supply <= 0n) throw new Error("supply must be positive");
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18)
    throw new Error("decimals must be an integer 0-18");
  const units = supply * 10n ** BigInt(decimals);
  if (units >= 2n ** 64n) throw new Error("supply exceeds u64 base units");
  return units;
}

/** Parse/validate a user-entered supply string. Returns null if invalid. */
export function parseSupply(input: string, decimals: number): bigint | null {
  const cleaned = input.replace(/[,\s]/g, "");
  if (!/^\d+$/.test(cleaned)) return null;
  try {
    const supply = BigInt(cleaned);
    supplyBaseUnits(supply, decimals);
    return supply;
  } catch {
    return null;
  }
}
