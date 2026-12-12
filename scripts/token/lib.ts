import { createHash } from "crypto";
import { readFileSync, existsSync } from "fs";
import {
  Connection,
  Keypair,
  PublicKey,
  TransactionInstruction,
} from "@solana/web3.js";
import { TOKEN_CONFIG, TOKEN_METADATA_PROGRAM_ID } from "./config";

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
  if (!Array.isArray(raw) || raw.length !== 64) {
    throw new Error(`Invalid keypair file: ${path}`);
  }
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

export function metadataPda(mint: PublicKey): PublicKey {
  const programId = new PublicKey(TOKEN_METADATA_PROGRAM_ID);
  return PublicKey.findProgramAddressSync(
    [Buffer.from("metadata"), programId.toBuffer(), mint.toBuffer()],
    programId,
  )[0];
}

// --- Metaplex CreateMetadataAccountV3 (discriminator 33), manual Borsh ---
function borshString(s: string): Buffer {
  const bytes = Buffer.from(s, "utf8");
  const len = Buffer.alloc(4);
  len.writeUInt32LE(bytes.length, 0);
  return Buffer.concat([len, bytes]);
}

export interface MetadataData {
  name: string;
  symbol: string;
  uri: string;
  sellerFeeBasisPoints: number;
}

/** Serialize CreateMetadataAccountV3 instruction data (DataV2, no creators/collection/uses). */
export function serializeCreateMetadataV3(data: MetadataData): Buffer {
  if (data.name.length > 32) throw new Error("metadata name > 32 chars");
  if (data.symbol.length > 10) throw new Error("metadata symbol > 10 chars");
  if (data.uri.length > 200) throw new Error("metadata uri > 200 chars");
  const sellerFee = Buffer.alloc(2);
  sellerFee.writeUInt16LE(data.sellerFeeBasisPoints, 0);
  return Buffer.concat([
    Buffer.from([33]), // CreateMetadataAccountV3
    borshString(data.name),
    borshString(data.symbol),
    borshString(data.uri),
    sellerFee,
    Buffer.from([0]), // creators: None
    Buffer.from([0]), // collection: None
    Buffer.from([0]), // uses: None
    Buffer.from([1]), // isMutable: true
    Buffer.from([0]), // collectionDetails: None
  ]);
}

export function createMetadataInstruction(args: {
  mint: PublicKey;
  mintAuthority: PublicKey;
  payer: PublicKey;
  updateAuthority: PublicKey;
  data: MetadataData;
}): TransactionInstruction {
  const programId = new PublicKey(TOKEN_METADATA_PROGRAM_ID);
  const metadata = metadataPda(args.mint);
  return new TransactionInstruction({
    programId,
    keys: [
      { pubkey: metadata, isSigner: false, isWritable: true },
      { pubkey: args.mint, isSigner: false, isWritable: false },
      { pubkey: args.mintAuthority, isSigner: true, isWritable: false },
      { pubkey: args.payer, isSigner: true, isWritable: true },
      { pubkey: args.updateAuthority, isSigner: false, isWritable: false },
      {
        pubkey: new PublicKey("11111111111111111111111111111111"),
        isSigner: false,
        isWritable: false,
      },
      // Rent sysvar is required by the program's account list.
      {
        pubkey: new PublicKey("SysvarRent111111111111111111111111111111111"),
        isSigner: false,
        isWritable: false,
      },
    ],
    data: serializeCreateMetadataV3(args.data),
  });
}

/** Size Metaplex allocates for a metadata account (MAX_METADATA_LEN). */
export const METADATA_ACCOUNT_SIZE = 679;

export function lamportsToSol(lamports: number): string {
  return (lamports / 1e9).toFixed(9).replace(/0+$/, "").replace(/\.$/, ".0");
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}
