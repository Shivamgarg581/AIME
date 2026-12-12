import { describe, expect, it } from "vitest";
import { PublicKey } from "@solana/web3.js";
import {
  TOKEN_CONFIG,
  supplyBaseUnits,
  validateAllocations,
} from "../scripts/token/config";
import {
  serializeCreateMetadataV3,
  metadataPda,
} from "../scripts/token/lib";

describe("AIME token config", () => {
  it("defaults: AIME/AIME, 1B supply, 9 decimals", () => {
    expect(TOKEN_CONFIG.name).toBe("AIME");
    expect(TOKEN_CONFIG.symbol).toBe("AIME");
    expect(TOKEN_CONFIG.totalSupply).toBe(1_000_000_000n);
    expect(TOKEN_CONFIG.decimals).toBe(9);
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
  it("metadata serialization starts with discriminator 33", () => {
    const buf = serializeCreateMetadataV3({
      name: "AIME",
      symbol: "AIME",
      uri: TOKEN_CONFIG.metadataUri,
      sellerFeeBasisPoints: 0,
    });
    expect(buf[0]).toBe(33);
    expect(buf.includes(Buffer.from("AIME"))).toBe(true);
  });
  it("metadata PDA derives deterministically", () => {
    const mint = new PublicKey("11111111111111111111111111111112");
    expect(metadataPda(mint).toBase58()).toBe(metadataPda(mint).toBase58());
  });
});
