/**
 * Read-only mainnet cost estimate. No keys, no transactions, no broadcast.
 * Usage: npm run token:estimate
 */
import { MINT_SIZE, ACCOUNT_SIZE } from "@solana/spl-token";
import { getConnection, METADATA_ACCOUNT_SIZE, lamportsToSol } from "./lib";
import { MAINNET_GENESIS_HASH, TOKEN_CONFIG } from "./config";

async function main() {
  const connection = getConnection();
  const genesis = await connection.getGenesisHash();
  console.log(`RPC: ${TOKEN_CONFIG.rpcUrl}`);
  console.log(`Genesis hash: ${genesis}`);
  console.log(
    genesis === MAINNET_GENESIS_HASH
      ? "Network verified: Solana MAINNET"
      : "WARNING: not mainnet genesis hash",
  );

  const [mintRent, ataRent, metadataRent, feePerSig] = await Promise.all([
    connection.getMinimumBalanceForRentExemption(MINT_SIZE),
    connection.getMinimumBalanceForRentExemption(ACCOUNT_SIZE),
    connection.getMinimumBalanceForRentExemption(METADATA_ACCOUNT_SIZE),
    Promise.resolve(5000), // Solana base fee: 5,000 lamports per signature
  ]);

  // Plan: 2 transactions.
  // Tx1 (signers: fee-payer, mint keypair, owner mint-authority): create mint + init mint.
  // Tx2 (signers: fee-payer, owner): create treasury ATA + mint supply + metadata.
  const tx1Sigs = 3;
  const tx2Sigs = 2;
  const fees = feePerSig * (tx1Sigs + tx2Sigs);
  const metaplexFee = 10_000_000; // Metaplex Token Metadata protocol fee (0.01 SOL)
  const total = mintRent + ataRent + metadataRent + metaplexFee + fees;

  const rows: [string, number][] = [
    [`Mint account rent (${MINT_SIZE} bytes)`, mintRent],
    [`Treasury ATA rent (${ACCOUNT_SIZE} bytes)`, ataRent],
    [`Metaplex metadata account rent (${METADATA_ACCOUNT_SIZE} bytes)`, metadataRent],
    [`Metaplex metadata protocol fee`, metaplexFee],
    [`Transaction fees (${tx1Sigs + tx2Sigs} signatures x ${feePerSig} lamports)`, fees],
  ];
  console.log("\nAIME mainnet creation cost (exact, from live RPC):");
  for (const [label, lamports] of rows) {
    console.log(`  ${label}: ${lamports} lamports = ${lamportsToSol(lamports)} SOL`);
  }
  console.log(`  TOTAL: ${total} lamports = ${lamportsToSol(total)} SOL`);
  console.log(
    "\nRent is refundable only if accounts are closed (mint/metadata effectively permanent).",
  );
  console.log("No transaction was sent. This was read-only.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
