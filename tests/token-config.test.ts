import { describe, expect, it } from "vitest";
import { PublicKey } from "@solana/web3.js";
import {
  TOKEN_CONFIG,
  supplyBaseUnits,
  validateAllocations,
} from "../scripts/token/config";
import {
  buildTokenMetadata,
  createTokenMetadataInitializeInstruction,
  mintAccountSpace,
  treasuryAtaSpace,
  TOKEN_2022_PROGRAM_ID,
} from "../scripts/token/lib";

describe("AIME token config (Token-2022)", () => {
  it("defaults: AIME/AIME, 1B supply, 9 decimals", () => {
    expect(TOKEN_CONFIG.name).toBe("AIME");
    expect(TOKEN_CONFIG.symbol).toBe("AIME");
    expect(TOKEN_CONFIG.totalSupply).toBe(1_000_000_000n);
    expect(TOKEN_CONFIG.decimals).toBe(9);
  });
  it("standard is Token-2022 with metadata extensions only", () => {
    expect(TOKEN_CONFIG.standard).toBe("token-2022");
    expect([...TOKEN_CONFIG.extensionsEnabled]).toEqual([
      "MetadataPointer",
      "TokenMetadata",
    ]);
    for (const ext of ["TransferFeeConfig", "TransferHook", "PermanentDelegate"]) {
      expect(TOKEN_CONFIG.extensionsDisabled).toContain(ext);
      expect(TOKEN_CONFIG.extensionsEnabled).not.toContain(ext);
    }
  });
  it("funding target is 0.005 SOL", () => {
    expect(TOKEN_CONFIG.fundingTargetLamports).toBe(5_000_000);
  });
  it("supply base units = 1e18 and fits u64", () => {
    const units = supplyBaseUnits();
    expect(units).toBe(10n ** 18n);
    expect(units < 2n ** 64n).toBe(true);
  });
  it("placeholder allocations sum to 100", () => {
    expect(validateAllocations(TOKEN_CONFIG.allocationsUnapproved)).toEqual({
      ok: true,
      total: 100,
    });
  });
  it("mint space includes Metadata Pointer + native metadata (375 bytes)", () => {
    const metadata = buildTokenMetadata({
      mint: PublicKey.default,
      updateAuthority: PublicKey.default,
    });
    expect(metadata.name).toBe("AIME");
    expect(metadata.symbol).toBe("AIME");
    expect(metadata.uri).toBe("https://aimecrypto.vercel.app/token-metadata.json");
    expect(metadata.additionalMetadata).toEqual([]);
    expect(mintAccountSpace(metadata)).toBe(375);
  });
  it("treasury ATA space is 170 bytes (Token-2022 ImmutableOwner)", () => {
    expect(treasuryAtaSpace()).toBe(170);
  });
  it("metadata initialize instruction targets Token-2022 program + mint itself", () => {
    const mint = new PublicKey("11111111111111111111111111111112");
    const owner = new PublicKey("11111111111111111111111111111113");
    const ix = createTokenMetadataInitializeInstruction({
      mint,
      updateAuthority: owner,
      mintAuthority: owner,
    });
    expect(ix.programId.equals(TOKEN_2022_PROGRAM_ID)).toBe(true);
    expect(ix.keys[0].pubkey.equals(mint)).toBe(true); // metadata = mint
    expect(ix.data.includes(Buffer.from("AIME"))).toBe(true);
  });
});
