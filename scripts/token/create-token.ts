/**
 * Create the real AIME SPL token on Solana MAINNET.
 *
 * Safety gates (all required to broadcast):
 *   1. --execute flag
 *   2. env AIME_MAINNET_APPROVED=yes  (owner's explicit approval)
 *   3. RPC genesis hash == mainnet
 *   4. Fee-payer balance covers rent + fees
 *   5. Simulation succeeds first
 * Without --execute this is a dry run: it builds + simulates only.
 *
 * Roles (separate on purpose):
 *   - Owner keypair  = mint authority + freeze authority + metadata update
 *                      authority + treasury ATA owner. Controls the token.
 *   - Fee-payer      = pays rent/fees only. A sponsor fee-payer gains NO
 *                      ownership: it cannot mint, freeze, or change metadata.
 *                      Defaults to owner if FEE_PAYER_KEYPAIR not set.
 *
 * Env:
 *   OWNER_KEYPAIR=keys/owner-keypair.json
 *   FEE_PAYER_KEYPAIR=keys/fee-payer-keypair.json   (optional, sponsor)
 *   SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
 *
 * Usage:
 *   npm run token:create                # dry run + simulation
 *   AIME_MAINNET_APPROVED=yes npm run token:create -- --execute
 */
import {
  Keypair,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  MINT_SIZE,
  ACCOUNT_SIZE,
  TOKEN_PROGRAM_ID,
  createInitializeMint2Instruction,
  createAssociatedTokenAccountInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
  getMinimumBalanceForRentExemptMint,
} from "@solana/spl-token";
import { writeFileSync } from "fs";
import {
  getConnection,
  loadKeypair,
  createMetadataInstruction,
  METADATA_ACCOUNT_SIZE,
  lamportsToSol,
} from "./lib";
import { MAINNET_GENESIS_HASH, TOKEN_CONFIG, supplyBaseUnits } from "./config";

async function main() {
  const execute = process.argv.includes("--execute");
  const approved = process.env.AIME_MAINNET_APPROVED === "yes";
  if (execute && !approved) {
    console.error(
      "REFUSED: --execute requires AIME_MAINNET_APPROVED=yes (owner explicit approval).",
    );
    process.exit(1);
  }

  const connection = getConnection();
  const genesis = await connection.getGenesisHash();
  if (genesis !== MAINNET_GENESIS_HASH) {
    console.error(`REFUSED: RPC is not mainnet (genesis ${genesis}).`);
    process.exit(1);
  }
  console.log("Network verified: Solana MAINNET");

  const owner = loadKeypair(process.env.OWNER_KEYPAIR ?? "keys/owner-keypair.json");
  const feePayer = process.env.FEE_PAYER_KEYPAIR
    ? loadKeypair(process.env.FEE_PAYER_KEYPAIR)
    : owner;
  console.log(`Owner (mint/freeze/metadata authority): ${owner.publicKey.toBase58()}`);
  console.log(
    `Fee payer: ${feePayer.publicKey.toBase58()}${feePayer === owner ? " (same as owner)" : " (sponsor: pays fees/rent only, no ownership)"}`,
  );
  console.log(
    `Token: ${TOKEN_CONFIG.name} (${TOKEN_CONFIG.symbol}), supply ${TOKEN_CONFIG.totalSupply.toLocaleString("en-US")}, decimals ${TOKEN_CONFIG.decimals}`,
  );

  const [mintRent, ataRent, metadataRent] = await Promise.all([
    getMinimumBalanceForRentExemptMint(connection),
    connection.getMinimumBalanceForRentExemption(ACCOUNT_SIZE),
    connection.getMinimumBalanceForRentExemption(METADATA_ACCOUNT_SIZE),
  ]);
  const estimatedFees = 5000 * 5; // 5 signatures across 2 txs at base fee
  const needed = mintRent + ataRent + metadataRent + 10_000_000 + estimatedFees; // + Metaplex 0.01 SOL protocol fee
  const balance = await connection.getBalance(feePayer.publicKey);
  console.log(`Fee-payer balance: ${lamportsToSol(balance)} SOL`);
  console.log(`Estimated needed:  ${lamportsToSol(needed)} SOL`);
  if (balance < needed) {
    console.error(
      `INSUFFICIENT FUNDS: need ${lamportsToSol(needed - balance)} more SOL in fee-payer wallet. Nothing sent.`,
    );
    process.exit(1);
  }

  const mint = Keypair.generate();
  const treasuryAta = getAssociatedTokenAddressSync(mint.publicKey, owner.publicKey);
  console.log(`New mint address (not created yet): ${mint.publicKey.toBase58()}`);
  console.log(`Treasury ATA: ${treasuryAta.toBase58()}`);

  const tx1 = new Transaction().add(
    SystemProgram.createAccount({
      fromPubkey: feePayer.publicKey,
      newAccountPubkey: mint.publicKey,
      space: MINT_SIZE,
      lamports: mintRent,
      programId: TOKEN_PROGRAM_ID,
    }),
    createInitializeMint2Instruction(
      mint.publicKey,
      TOKEN_CONFIG.decimals,
      owner.publicKey, // mint authority = owner
      owner.publicKey, // freeze authority = owner (revoke later only with approval)
    ),
  );

  const tx2 = new Transaction().add(
    createAssociatedTokenAccountInstruction(
      feePayer.publicKey,
      treasuryAta,
      owner.publicKey,
      mint.publicKey,
    ),
    createMintToInstruction(
      mint.publicKey,
      treasuryAta,
      owner.publicKey,
      supplyBaseUnits(),
    ),
    createMetadataInstruction({
      mint: mint.publicKey,
      mintAuthority: owner.publicKey,
      payer: feePayer.publicKey,
      updateAuthority: owner.publicKey,
      data: {
        name: TOKEN_CONFIG.name,
        symbol: TOKEN_CONFIG.symbol,
        uri: TOKEN_CONFIG.metadataUri,
        sellerFeeBasisPoints: 0,
      },
    }),
  );

  // Simulate both before any broadcast.
  for (const [label, tx, signers] of [
    ["Tx1 create+init mint", tx1, [feePayer, mint, owner]],
    ["Tx2 ATA+mint supply+metadata", tx2, [feePayer, owner]],
  ] as const) {
    tx.feePayer = feePayer.publicKey;
    tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
    tx.sign(...signers);
    const sim = await connection.simulateTransaction(tx);
    if (sim.value.err) {
      console.error(`${label} simulation FAILED:`, JSON.stringify(sim.value.err));
      console.error((sim.value.logs ?? []).join("\n"));
      process.exit(1);
    }
    console.log(`${label}: simulation OK (${sim.value.unitsConsumed ?? "?"} CU)`);
  }

  if (!execute) {
    console.log(
      "\nDRY RUN complete. Nothing was broadcast. Mint above does not exist on-chain yet.",
    );
    console.log(
      "To deploy for real (irreversible): AIME_MAINNET_APPROVED=yes npm run token:create -- --execute",
    );
    return;
  }

  console.log("\nBroadcasting Tx1...");
  const sig1 = await sendAndConfirmTransaction(connection, tx1, [feePayer, mint, owner]);
  console.log(`Tx1 confirmed: https://explorer.solana.com/tx/${sig1}`);
  console.log("Broadcasting Tx2...");
  tx2.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
  const sig2 = await sendAndConfirmTransaction(connection, tx2, [feePayer, owner]);
  console.log(`Tx2 confirmed: https://explorer.solana.com/tx/${sig2}`);

  const report = {
    token: TOKEN_CONFIG.name,
    symbol: TOKEN_CONFIG.symbol,
    network: "mainnet-beta",
    mintAddress: mint.publicKey.toBase58(),
    treasuryAta: treasuryAta.toBase58(),
    ownerAuthority: owner.publicKey.toBase58(),
    feePayer: feePayer.publicKey.toBase58(),
    totalSupply: TOKEN_CONFIG.totalSupply.toString(),
    decimals: TOKEN_CONFIG.decimals,
    metadataUri: TOKEN_CONFIG.metadataUri,
    transactions: [sig1, sig2],
    explorer: `https://explorer.solana.com/address/${mint.publicKey.toBase58()}`,
    deployedAt: new Date().toISOString(),
  };
  writeFileSync("token-deployment-report.json", JSON.stringify(report, null, 2));
  console.log("\nDEPLOYED. Report written to token-deployment-report.json");
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
