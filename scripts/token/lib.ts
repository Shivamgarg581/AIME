import { createHash } from "crypto";
import { readFileSync, existsSync } from "fs";
import {
  Connection,
  Keypair,
  PublicKey,
  TransactionInstruction,
} from "@solana/web3.js";
import {
  ExtensionType,
  TOKEN_2022_PROGRAM_ID,
  getAccountLen,
  getMintLen,
} from "@solana/spl-token";
import {
  createInitializeInstruction,
  pack,
  type TokenMetadata,
} from "@solana/spl-token-metadata";
import { TOKEN_CONFIG } from "./config";

export { TOKEN_2022_PROGRAM_ID };

export function getConnection(): Connection {
  return new Connection(TOKEN_CONFIG.rpcUrl, "confirmed");
}

/** Load a local keypair file (JSON array of 64 bytes). Never log contents. */
export function loadKeypair(path: string): Keypair {
  if (!existsSync(path)) {
    throw new Error(
      `Keypair file not found: ${path}\nCreate one locally with: npm run token:wallet`,
    );
  }
  const raw = JSON.parse(readFileSync(path, "utf8")) as number[];
  if (
    !Array.isArray(raw) ||
    raw.length !== 64 ||
    !raw.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)
  ) {
    throw new Error(`Invalid keypair file: ${path}`);
  }
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

/**
 * Native Token-2022 metadata stored inside the mint account itself
 * (Metadata Pointer points at the mint). No Metaplex account, no
 * Metaplex protocol fee. additionalMetadata stays empty.
 */
export function buildTokenMetadata(args: {
  mint: PublicKey;
  updateAuthority: PublicKey;
}): TokenMetadata {
  return {
    mint: args.mint,
    updateAuthority: args.updateAuthority,
    name: TOKEN_CONFIG.name,
    symbol: TOKEN_CONFIG.symbol,
    uri: TOKEN_CONFIG.metadataUri,
    additionalMetadata: [],
  };
}

/** TLV header (type u16 + length u16) preceding each extension entry. */
export const TLV_HEADER_SIZE = 4;

/**
 * Exact mint account space: base mint + Metadata Pointer extension
 * (getMintLen) + Token Metadata TLV entry (header + packed metadata).
 * For AIME/AIME + the production metadata URI this is 375 bytes.
 * The account is allocated at full size up front so metadata
 * initialization needs no realloc / extra rent transfer.
 */
export function mintAccountSpace(metadata: TokenMetadata): number {
  return (
    getMintLen([ExtensionType.MetadataPointer]) +
    TLV_HEADER_SIZE +
    pack(metadata).length
  );
}

/** Space for a Token-2022 associated token account (ImmutableOwner ext). */
export function treasuryAtaSpace(): number {
  return getAccountLen([ExtensionType.ImmutableOwner]);
}

/**
 * Initialize native token metadata in the mint. The mint must already be
 * allocated with mintAccountSpace() bytes and rent for that size, the
 * Metadata Pointer must point at the mint, and the mint authority signs.
 */
export function createTokenMetadataInitializeInstruction(args: {
  mint: PublicKey;
  updateAuthority: PublicKey;
  mintAuthority: PublicKey;
}): TransactionInstruction {
  return createInitializeInstruction({
    programId: TOKEN_2022_PROGRAM_ID,
    metadata: args.mint, // metadata lives in the mint account itself
    updateAuthority: args.updateAuthority,
    mint: args.mint,
    mintAuthority: args.mintAuthority,
    name: TOKEN_CONFIG.name,
    symbol: TOKEN_CONFIG.symbol,
    uri: TOKEN_CONFIG.metadataUri,
  });
}

export function lamportsToSol(lamports: number): string {
  return (lamports / 1e9).toFixed(9).replace(/0+$/, "").replace(/\.$/, ".0");
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}
