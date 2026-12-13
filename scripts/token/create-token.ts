/**
 * Create the real AIME token on Solana MAINNET (Token-2022, Metadata
 * Pointer + native Token Metadata ONLY — no transfer fee/hook, no
 * permanent delegate, no other extensions).
 *
 * Safety gates (all required to broadcast):
 *   1. --execute flag
 *   2. env AIME_MAINNET_APPROVED=yes  (owner's explicit approval)
 *   3. RPC genesis hash == mainnet
 *   4. Fee-payer balance covers rent + fees
 *   5. Simulation succeeds first
 * Without --execute this is a dry run: it builds + simulates only.
 * Owner approval of the Token-2022 switch is NOT approval to broadcast.
 *
 * Roles (separate on purpose):
 *   - Owner keypair  = mint authority + freeze authority + metadata
 *                      update authority + treasury ATA owner. Controls
 *                      the token.
 *   - Fee-payer      = pays rent/fees only (sponsored deployment). A
 *                      sponsor fee-payer gains NO ownership: it cannot
 *                      mint, freeze, or change metadata. Defaults to
 *                      owner if FEE_PAYER_KEYPAIR not set.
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
  TOKEN_2022_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createInitializeMetadataPointerInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
  getMintLen,
  ExtensionType,
} from "@solana/spl-token";
import { writeFileSync } from "fs";
import {
  buildTokenMetadata,
  createTokenMetadataInitializeInstruction,
  getConnection,
  lamportsToSol,
  loadKeypair,
  mintAccountSpace,
  treasuryAtaSpace,
} from "./lib";
import { MAINNET_GENESIS_HASH, TOKEN_CONFIG, supplyBaseUnits } from "./config";

async function main() {
  const execute = process.argv.includes("--execute");
  // Legacy creation script: never create a duplicate live mint.
  if (execute) {
    console.error("REFUSED: AIME is already published at HRYqeRAeHUt6xKGBDxDwgUyCVHbLacyMU8v1RMzDR5y9 on Solana Mainnet.");
    process.exit(1);
  }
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
    `Token: ${TOKEN_CONFIG.name} (${TOKEN_CONFIG.symbol}), Token-2022, supply ${TOKEN_CONFIG.totalSupply.toLocaleString("en-US")}, decimals ${TOKEN_CONFIG.decimals}`,
  );
  console.log(
    `Extensions: ${TOKEN_CONFIG.extensionsEnabled.join(" + ")} only (no transfer fee/hook, no permanent delegate)`,
  );

  const mint = Keypair.generate();
  const metadata = buildTokenMetadata({
    mint: mint.publicKey,
    updateAuthority: owner.publicKey,
  });
  const mintSpace = getMintLen([ExtensionType.MetadataPointer]);
  // Create base pointer-sized mint, but prepay rent for native metadata realloc.
  const fullMintSpace = mintAccountSpace(metadata);
  const [mintRent, ataRent] = await Promise.all([
    connection.getMinimumBalanceForRentExemption(fullMintSpace),
    connection.getMinimumBalanceForRentExemption(treasuryAtaSpace()),
  ]);
  const estimatedFees = 5000 * 5; // 5 signatures across 2 txs at base fee
  const needed = mintRent + ataRent + estimatedFees;
  const balance = await connection.getBalance(feePayer.publicKey);
  console.log(`Fee-payer balance: ${lamportsToSol(balance)} SOL`);
  console.log(`Estimated needed:  ${lamportsToSol(needed)} SOL`);
  if (balance < needed) {
    console.error(
      `INSUFFICIENT FUNDS: need ${lamportsToSol(needed - balance)} more SOL in fee-payer wallet. Nothing sent.`,
    );
    process.exit(1);
  }

  const treasuryAta = getAssociatedTokenAddressSync(
    mint.publicKey,
    owner.publicKey,
    false,
    TOKEN_2022_PROGRAM_ID,
  );
  console.log(`New mint address (not created yet): ${mint.publicKey.toBase58()}`);
  console.log(`Treasury ATA: ${treasuryAta.toBase58()}`);

  // Tx1: allocate pointer-only mint space, prepay final rent, point metadata
  // at the mint itself, initialize mint, initialize native metadata.
  // Pointer must be initialized before the mint; metadata after it.
  const tx1 = new Transaction().add(
    SystemProgram.createAccount({
      fromPubkey: feePayer.publicKey,
      newAccountPubkey: mint.publicKey,
      space: mintSpace,
      lamports: mintRent,
      programId: TOKEN_2022_PROGRAM_ID,
    }),
    createInitializeMetadataPointerInstruction(
      mint.publicKey,
      owner.publicKey, // pointer authority = owner
      mint.publicKey, // metadata address = the mint itself
      TOKEN_2022_PROGRAM_ID,
    ),
    createInitializeMint2Instruction(
      mint.publicKey,
      TOKEN_CONFIG.decimals,
      owner.publicKey, // mint authority = owner
      owner.publicKey, // freeze authority = owner (revoke later only with approval)
      TOKEN_2022_PROGRAM_ID,
    ),
    createTokenMetadataInitializeInstruction({
      mint: mint.publicKey,
      updateAuthority: owner.publicKey,
      mintAuthority: owner.publicKey,
    }),
  );

  const tx2 = new Transaction().add(
    createAssociatedTokenAccountInstruction(
      feePayer.publicKey,
      treasuryAta,
      owner.publicKey,
      mint.publicKey,
      TOKEN_2022_PROGRAM_ID,
    ),
    createMintToInstruction(
      mint.publicKey,
      treasuryAta,
      owner.publicKey,
      supplyBaseUnits(),
      [],
      TOKEN_2022_PROGRAM_ID,
    ),
  );

  // Simulate both before any broadcast. Tx2 depends on Tx1's mint, so in
  // dry-run its simulation may fail with account-not-found; that specific
  // failure is reported, not hidden. With --execute, Tx2 is re-simulated
  // after Tx1 confirms and must pass before broadcast.
  for (const [label, tx, signers] of [
    ["Tx1 create mint + metadata pointer + native metadata", tx1, [feePayer, mint, owner]],
    ["Tx2 treasury ATA + mint supply", tx2, [feePayer, owner]],
  ] as const) {
    tx.feePayer = feePayer.publicKey;
    tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
    tx.sign(...signers);
    const sim = await connection.simulateTransaction(tx);
    if (sim.value.err) {
      console.error(`${label} simulation FAILED:`, JSON.stringify(sim.value.err));
      console.error((sim.value.logs ?? []).join("\n"));
      if (execute || label.startsWith("Tx1")) process.exit(1);
      console.error(
        "(Expected in dry-run: Tx2 needs the mint from Tx1, which is not broadcast. Nothing sent.)",
      );
    } else {
      console.log(`${label}: simulation OK (${sim.value.unitsConsumed ?? "?"} CU)`);
    }
  }

  if (!execute) {
    console.log(
      "\nDRY RUN complete. Nothing was broadcast. Mint above does not exist on-chain yet.",
    );
    console.log(
      "To deploy for real (irreversible, owner approval required): AIME_MAINNET_APPROVED=yes npm run token:create -- --execute",
    );
    return;
  }

  // Refresh blockhash + re-simulate Tx1 immediately before broadcast so a
  // stale simulation blockhash can never be sent.
  tx1.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
  tx1.sign(feePayer, mint, owner);
  const sim1 = await connection.simulateTransaction(tx1);
  if (sim1.value.err) {
    console.error("Tx1 re-simulation FAILED:", JSON.stringify(sim1.value.err));
    console.error((sim1.value.logs ?? []).join("\n"));
    process.exit(1);
  }
  console.log("\nBroadcasting Tx1...");
  const sig1 = await sendAndConfirmTransaction(connection, tx1, [feePayer, mint, owner]);
  console.log(`Tx1 confirmed: https://explorer.solana.com/tx/${sig1}`);
  // Re-simulate Tx2 now that the mint exists; must pass before broadcast.
  tx2.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
  tx2.sign(feePayer, owner);
  const sim2 = await connection.simulateTransaction(tx2);
  if (sim2.value.err) {
    console.error("Tx2 simulation FAILED after Tx1:", JSON.stringify(sim2.value.err));
    console.error((sim2.value.logs ?? []).join("\n"));
    console.error(`Mint exists (${mint.publicKey.toBase58()}) but supply not minted. Fix and retry Tx2 manually.`);
    process.exit(1);
  }
  console.log("Broadcasting Tx2...");
  const sig2 = await sendAndConfirmTransaction(connection, tx2, [feePayer, owner]);
  console.log(`Tx2 confirmed: https://explorer.solana.com/tx/${sig2}`);

  const report = {
    token: TOKEN_CONFIG.name,
    symbol: TOKEN_CONFIG.symbol,
    standard: "token-2022",
    extensions: [...TOKEN_CONFIG.extensionsEnabled],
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
