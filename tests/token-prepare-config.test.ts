import { describe, expect, it } from "vitest";
import { PublicKey } from "@solana/web3.js";
import {
  AIME_TOKEN,
  aimeFundingAddress,
  fundingShortfallLamports,
  parseSupply,
  supplyBaseUnits,
} from "../src/lib/token-config";

describe("shared token config (Phantom approval flow)", () => {
  it("owner address is the owner's public Phantom address", () => {
    expect(AIME_TOKEN.ownerAddress).toBe(
      "6cobVQNAS3hZEEKCYsA2Kv9KfAw6HdsShq8Whix4sDUf",
    );
    expect(() => new PublicKey(AIME_TOKEN.ownerAddress)).not.toThrow();
    expect(aimeFundingAddress()).toBe(AIME_TOKEN.ownerAddress);
  });
  it("exact cost adds up and target covers it", () => {
    const c = AIME_TOKEN.costLamports;
    expect(c.mintRent + c.ataRent + c.fees).toBe(c.total);
    expect(c.total).toBe(2_087_575); // 0.002087575 SOL
    expect(AIME_TOKEN.fundingTargetLamports).toBe(5_000_000);
    expect(AIME_TOKEN.fundingTargetLamports).toBeGreaterThan(c.total);
  });
  it("shortfall math vs 0.005 SOL target", () => {
    expect(fundingShortfallLamports(0)).toBe(5_000_000);
    expect(fundingShortfallLamports(2_087_575)).toBe(2_912_425);
    expect(fundingShortfallLamports(5_000_000)).toBe(0);
    expect(fundingShortfallLamports(9_000_000)).toBe(0);
  });
  it("supply parsing and base units", () => {
    expect(parseSupply("1000000000", 9)).toBe(1_000_000_000n);
    expect(parseSupply("1,000,000,000", 9)).toBe(1_000_000_000n);
    expect(parseSupply("0", 9)).toBeNull();
    expect(parseSupply("-5", 9)).toBeNull();
    expect(parseSupply("1.5", 9)).toBeNull();
    expect(parseSupply("abc", 9)).toBeNull();
    expect(supplyBaseUnits(1_000_000_000n, 9)).toBe(10n ** 18n);
    expect(() => supplyBaseUnits(10n ** 12n, 9)).toThrow(); // exceeds u64
  });
  it("metadata extensions only", () => {
    expect([...AIME_TOKEN.extensionsEnabled]).toEqual([
      "Metadata Pointer",
      "Native Token Metadata",
    ]);
  });
});
