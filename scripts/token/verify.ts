/**
 * Read-only verification of a deployed mint.
 * Usage: npm run token:verify -- <MINT_ADDRESS>
 */
import { PublicKey } from "@solana/web3.js";
import { getMint } from "@solana/spl-token";
import { getConnection, metadataPda } from "./lib";

async function main() {
  const mintArg = process.argv[2];
  if (!mintArg) {
    console.error("Usage: npm run token:verify -- <MINT_ADDRESS>");
    process.exit(1);
  }
  const mint = new PublicKey(mintArg);
  const connection = getConnection();
  const info = await getMint(connection, mint);
  console.log(`Mint: ${mint.toBase58()}`);
  console.log(`Decimals: ${info.decimals}`);
  console.log(`Supply (base units): ${info.supply.toString()}`);
  console.log(
    `Supply (whole tokens): ${(Number(info.supply) / 10 ** info.decimals).toLocaleString("en-US")}`,
  );
  console.log(`Mint authority: ${info.mintAuthority?.toBase58() ?? "REVOKED (fixed supply)"}`);
  console.log(`Freeze authority: ${info.freezeAuthority?.toBase58() ?? "REVOKED"}`);
  console.log(`Metadata PDA: ${metadataPda(mint).toBase58()}`);
  console.log(`Explorer: https://explorer.solana.com/address/${mint.toBase58()}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
