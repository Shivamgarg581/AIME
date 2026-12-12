/**
 * AIME token configuration.
 *
 * Standard: Solana Token-2022 with Metadata Pointer + native Token
 * Metadata ONLY. Owner (Shivam) approved switching from Original SPL +
 * Metaplex to Token-2022 on 12 Dec 2026. That approval is for the
 * standard switch only — NOT for broadcasting a mainnet transaction and
 * NOT for finalizing supply. Supply/allocations stay configurable until
 * explicit owner approval.
 */
export const TOKEN_CONFIG = {
  name: "AIME",
  symbol: "AIME",
  description:
    "AIME is the community rewards token of the AIME ecosystem: earn AIME Points from tasks, games, ads and referrals, and qualify for future revenue-funded rewards. Points are not cryptocurrency; rewards depend on real settled revenue and published rules. No guaranteed earnings.",
  image: "https://aimecrypto.vercel.app/designer/aime-coin.png",
  externalUrl: "https://aimecrypto.vercel.app",
  metadataUri: "https://aimecrypto.vercel.app/token-metadata.json",
  /** Token-2022 (Token Extensions program), native metadata in the mint. */
  standard: "token-2022" as const,
  /** Only these extensions are enabled. Everything else stays disabled:
   *  no transfer fee, no transfer hook, no permanent delegate, no
   *  non-transferable, no confidential transfer, no default account state. */
  extensionsEnabled: ["MetadataPointer", "TokenMetadata"] as const,
  extensionsDisabled: [
    "TransferFeeConfig",
    "TransferHook",
    "PermanentDelegate",
    "NonTransferable",
    "ConfidentialTransferMint",
    "DefaultAccountState",
    "MintCloseAuthority",
    "InterestBearingConfig",
    "ScaledUiAmountConfig",
    "PausableConfig",
  ] as const,
  /** Proposed total supply. Configurable until owner approval. */
  totalSupply: 1_000_000_000n,
  decimals: 9,
  network: "mainnet-beta" as const,
  rpcUrl: process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com",
  /** Target deployment funding (lamports), subject to exact estimate.
   *  0.005 SOL covers the Token-2022 creation cost with buffer. */
  fundingTargetLamports: 5_000_000,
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
