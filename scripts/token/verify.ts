/**
 * Read-only verification of a deployed Token-2022 mint.
 * Usage: npm run token:verify -- <MINT_ADDRESS>
 */
import { PublicKey } from "@solana/web3.js";
import {
  ExtensionType,
  TOKEN_2022_PROGRAM_ID,
  getExtensionTypes,
  getMint,
  getTokenMetadata,
} from "@solana/spl-token";
import { getConnection } from "./lib";
import { MAINNET_GENESIS_HASH, TOKEN_CONFIG } from "./config";

async function main() {
  const mintArg = process.argv[2];
  if (!mintArg) {
    console.error("Usage: npm run token:verify -- <MINT_ADDRESS>");
    process.exit(1);
  }
  const mint = new PublicKey(mintArg);
  const connection = getConnection();
  const genesis = await connection.getGenesisHash();
  if (genesis !== MAINNET_GENESIS_HASH) {
    console.error("REFUSED: RPC is not mainnet; verification must be on mainnet.");
    process.exit(1);
  }
  const account = await connection.getAccountInfo(mint);
  if (!account) {
    console.error(`Mint account not found: ${mint.toBase58()}`);
    process.exit(1);
  }
  console.log(`Mint: ${mint.toBase58()}`);
  console.log(
    `Program: ${account.owner.toBase58()}${account.owner.equals(TOKEN_2022_PROGRAM_ID) ? " (Token-2022)" : " (NOT Token-2022!)"}`,
  );
  const info = await getMint(connection, mint, "confirmed", TOKEN_2022_PROGRAM_ID);
  console.log(`Decimals: ${info.decimals}`);
  console.log(`Supply (base units): ${info.supply.toString()}`);
  console.log(
    `Supply (whole tokens): ${(Number(info.supply) / 10 ** info.decimals).toLocaleString("en-US")}`,
  );
  console.log(`Mint authority: ${info.mintAuthority?.toBase58() ?? "REVOKED (fixed supply)"}`);
  console.log(`Freeze authority: ${info.freezeAuthority?.toBase58() ?? "REVOKED"}`);
  const extensions = getExtensionTypes(info.tlvData);
  const extNames = extensions.map((e) => ExtensionType[e] ?? String(e));
  console.log(`Extensions: ${extNames.join(", ") || "none"}`);
  const allowed = new Set(["MetadataPointer", "TokenMetadata"]);
  const unexpected = extNames.filter((e) => !allowed.has(e));
  console.log(
    unexpected.length === 0
      ? "Extension check: PASS (Metadata Pointer + Token Metadata only)"
      : `Extension check: FAIL — unexpected extensions: ${unexpected.join(", ")}`,
  );
  console.log(
    `Decimals check: ${info.decimals === TOKEN_CONFIG.decimals ? "PASS" : `FAIL (expected ${TOKEN_CONFIG.decimals})`}`,
  );
  const metadata = await getTokenMetadata(
    connection,
    mint,
    "confirmed",
    TOKEN_2022_PROGRAM_ID,
  );
  if (metadata) {
    console.log(`Metadata name: ${metadata.name}`);
    console.log(`Metadata symbol: ${metadata.symbol}`);
    console.log(`Metadata URI: ${metadata.uri}`);
    console.log(
      `Metadata update authority: ${metadata.updateAuthority?.toBase58() ?? "REVOKED (immutable)"}`,
    );
  } else {
    console.log("Metadata: none found in mint");
  }
  console.log(`Explorer: https://explorer.solana.com/address/${mint.toBase58()}`);
  console.log(`Solscan: https://solscan.io/token/${mint.toBase58()}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
