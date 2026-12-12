/**
 * AIME token configuration.
 *
 * Supply and allocations are CONFIGURABLE and NOT final until the owner
 * (Shivam) explicitly approves them. Nothing in this file authorizes a
 * mainnet transaction.
 */
export const TOKEN_CONFIG = {
  name: "AIME",
  symbol: "AIME",
  description:
    "AIME is the community rewards token of the AIME ecosystem: earn AIME Points from tasks, games, ads and referrals, and qualify for future revenue-funded rewards. Points are not cryptocurrency; rewards depend on real settled revenue and published rules. No guaranteed earnings.",
  image: "https://aimecrypto.vercel.app/designer/aime-coin.png",
  externalUrl: "https://aimecrypto.vercel.app",
  metadataUri: "https://aimecrypto.vercel.app/token-metadata.json",
  /** Proposed total supply. Configurable until owner approval. */
  totalSupply: 1_000_000_000n,
  decimals: 9,
  network: "mainnet-beta" as const,
  rpcUrl: process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com",
  /**
   * UNAPPROVED placeholder allocations (percent). Do NOT finalize or
   * publish these without explicit owner approval.
   */
  allocationsUnapproved: {
    communityAirdrop: 40,
    futureEarningRewards: 25,
    ecosystemTreasury: 15,
    development: 8,
    founder: 5,
    partnerships: 4,
    futureLiquidity: 3,
  } as Record<string, number>,
};

/** Mainnet genesis hash, used to refuse running against devnet/testnet. */
export const MAINNET_GENESIS_HASH =
  "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";

/** Metaplex Token Metadata program. */
export const TOKEN_METADATA_PROGRAM_ID =
  "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s";

/** Raw base units for the configured supply (supply * 10^decimals). */
export function supplyBaseUnits(
  supply: bigint = TOKEN_CONFIG.totalSupply,
  decimals: number = TOKEN_CONFIG.decimals,
): bigint {
  if (supply <= 0n) throw new Error("supply must be positive");
  if (decimals < 0 || decimals > 18) throw new Error("decimals out of range");
  return supply * 10n ** BigInt(decimals);
}

export function validateAllocations(
  allocations: Record<string, number>,
): { ok: boolean; total: number } {
  const total = Object.values(allocations).reduce((a, b) => a + b, 0);
  return { ok: Math.abs(total - 100) < 1e-9, total };
}
