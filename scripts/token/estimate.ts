/**
 * Read-only mainnet cost estimate for AIME on Token-2022.
 * No keys, no transactions, no broadcast.
 * Usage: npm run token:estimate
 */
import { PublicKey } from "@solana/web3.js";
import {
  buildTokenMetadata,
  getConnection,
  lamportsToSol,
  mintAccountSpace,
  treasuryAtaSpace,
} from "./lib";
import { MAINNET_GENESIS_HASH, TOKEN_CONFIG } from "./config";

async function main() {
  const connection = getConnection();
  const genesis = await connection.getGenesisHash();
  console.log(`RPC: ${TOKEN_CONFIG.rpcUrl}`);
  console.log(`Genesis hash: ${genesis}`);
  if (genesis !== MAINNET_GENESIS_HASH) {
    console.error("REFUSED: RPC is not mainnet; estimate would not be exact.");
    process.exit(1);
  }
  console.log("Network verified: Solana MAINNET");

  // Metadata size depends only on name/symbol/URI lengths, so placeholder
  // pubkeys give the exact byte count for the real mint/owner.
  const metadata = buildTokenMetadata({
    mint: PublicKey.default,
    updateAuthority: PublicKey.default,
  });
  const mintSpace = mintAccountSpace(metadata);
  const ataSpace = treasuryAtaSpace();

  const [mintRent, ataRent] = await Promise.all([
    connection.getMinimumBalanceForRentExemption(mintSpace),
    connection.getMinimumBalanceForRentExemption(ataSpace),
  ]);
  const feePerSig = 5000; // Solana base fee: 5,000 lamports per signature
  // Plan: 2 transactions.
  // Tx1 (signers: fee-payer, mint keypair, owner): create mint account +
  //     initialize Metadata Pointer + initialize mint + initialize native
  //     token metadata.
  // Tx2 (signers: fee-payer, owner): create treasury ATA + mint supply.
  const tx1Sigs = 3;
  const tx2Sigs = 2;
  const fees = feePerSig * (tx1Sigs + tx2Sigs);
  // No protocol fee: native Token-2022 metadata has no Metaplex 0.01 SOL fee.
  const total = mintRent + ataRent + fees;

  const rows: [string, number][] = [
    [
      `Mint account rent (${mintSpace} bytes: base mint + Metadata Pointer + native Token Metadata "${TOKEN_CONFIG.name}/${TOKEN_CONFIG.symbol}" uri ${TOKEN_CONFIG.metadataUri.length} chars)`,
      mintRent,
    ],
    [`Treasury ATA rent (${ataSpace} bytes, Token-2022)`, ataRent],
    [`Transaction fees (${tx1Sigs + tx2Sigs} signatures x ${feePerSig} lamports)`, fees],
  ];
  console.log("\nAIME Token-2022 mainnet creation cost (exact, from live RPC):");
  for (const [label, lamports] of rows) {
    console.log(`  ${label}: ${lamports} lamports = ${lamportsToSol(lamports)} SOL`);
  }
  console.log(`  TOTAL: ${total} lamports = ${lamportsToSol(total)} SOL`);
  console.log(
    `  Funding target: ${TOKEN_CONFIG.fundingTargetLamports} lamports = ${lamportsToSol(TOKEN_CONFIG.fundingTargetLamports)} SOL (${total <= TOKEN_CONFIG.fundingTargetLamports ? "covers total with buffer" : "BELOW total — increase target"})`,
  );
  console.log(
    "\nRent is refundable only if accounts are closed (mint effectively permanent).",
  );
  console.log("No transaction was sent. This was read-only.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
